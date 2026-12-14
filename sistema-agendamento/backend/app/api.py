from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import ValidationError
from fastapi.responses import Response
from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.datetime_utils import to_clinic_naive
from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.session import get_db
from app.client_identity import assert_client_identity_available
from app.client_import import IMPORT_TEMPLATE_CSV, clients_export_csv, import_clients_from_file, normalize_email_field
from app.deps import get_current_user, require_staff_admin
from app.models import Anamnesis, Appointment, AppointmentStatus, Client, Service, User, UserRole
from app.roles import get_clinical_professional, require_appointment_delete_access
from app.schemas import (
    AnamnesisCreate,
    AnamnesisRead,
    AppointmentCreate,
    AppointmentRead,
    AppointmentSeriesCreate,
    AppointmentSeriesResult,
    AppointmentUpdate,
    ChangePasswordRequest,
    ClientAnamnesisHintsRead,
    ClientCreate,
    ClientImportResult,
    ClientRead,
    ClientUpdate,
    LoginRequest,
    ServiceCreate,
    ServiceRead,
    ServiceUpdate,
    Token,
    UserProfileUpdate,
    UserRead,
    UserAdminCreate,
    UserAdminRead,
    UserAdminUpdate,
    AuditLogRead,
    ClientsReturnListResponse,
    MonthSummary,
    ReturnListClient,
    SupportTicketCreate,
    SupportTicketSent,
)
from app.audit import list_audit_logs, normalize_action_prefix, record_audit
from app.reports import (
    appointments_export_csv,
    appointments_in_month_query,
    clients_return_list,
    month_summary,
)
from app.services import (
    anamnesis_hints_for_client,
    create_weekly_appointment_series,
    find_therapist_conflict,
    list_appointments_in_range,
    list_recent_clients,
    serialize_appointment,
    serialize_appointment_from_db,
    serialize_user_read,
)
from app.support_attachments import read_support_attachments
from app.support_mail import SupportMailError, send_support_ticket_email, smtp_is_configured
from app.whatsapp_templates import (
    WhatsAppTemplates,
    WhatsAppTemplatesUpdate,
    dump_whatsapp_templates,
    resolve_whatsapp_templates,
)

router = APIRouter()


@router.get("/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/auth/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Token:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciais inválidas")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Usuário inativo")
    return Token(access_token=create_access_token(user.email))


@router.get("/auth/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)) -> UserRead:
    return serialize_user_read(current_user, include_templates=True)


@router.patch("/auth/me", response_model=UserRead)
def update_profile(
    payload: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserRead:
    user = db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário não encontrado")
    user.full_name = payload.full_name.strip()
    user.calendar_color = payload.calendar_color
    wa = payload.whatsapp_phone.strip() if payload.whatsapp_phone else None
    user.whatsapp_phone = wa or None
    db.commit()
    db.refresh(user)
    return serialize_user_read(user, include_templates=True)


@router.get("/auth/me/whatsapp-templates", response_model=WhatsAppTemplates)
def get_whatsapp_templates(current_user: User = Depends(get_current_user)) -> WhatsAppTemplates:
    return resolve_whatsapp_templates(current_user.whatsapp_templates)


@router.patch("/auth/me/whatsapp-templates", response_model=WhatsAppTemplates)
def update_whatsapp_templates(
    payload: WhatsAppTemplatesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WhatsAppTemplates:
    user = db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário não encontrado")
    user.whatsapp_templates = dump_whatsapp_templates(WhatsAppTemplates(**payload.model_dump()))
    db.commit()
    db.refresh(user)
    return resolve_whatsapp_templates(user.whatsapp_templates)


@router.post("/support/tickets", response_model=SupportTicketSent)
async def create_support_ticket(
    category: Annotated[str, Form()],
    subject: Annotated[str, Form()],
    message: Annotated[str, Form()],
    page_url: Annotated[str | None, Form()] = None,
    attachments: Annotated[list[UploadFile], File()] = [],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SupportTicketSent:
    if not smtp_is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="O envio de suporte por e-mail ainda não está configurado no servidor.",
        )
    try:
        payload = SupportTicketCreate.model_validate(
            {
                "category": category,
                "subject": subject,
                "message": message,
                "page_url": page_url.strip() if page_url and page_url.strip() else None,
            }
        )
    except ValidationError as exc:
        detail = "; ".join(err["msg"] for err in exc.errors())
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail) from exc

    attachment_items = await read_support_attachments(attachments)
    subject_clean = payload.subject.strip()
    message_clean = payload.message.strip()
    try:
        send_support_ticket_email(
            category=payload.category,
            subject_line=subject_clean,
            message=message_clean,
            reporter_name=current_user.full_name,
            reporter_email=current_user.email,
            reporter_role=current_user.role.value,
            page_url=payload.page_url,
            attachments=attachment_items,
        )
    except SupportMailError as err:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(err)) from err

    record_audit(
        db,
        user=current_user,
        action="support.ticket_sent",
        summary=f"Ticket de suporte ({payload.category}): {subject_clean[:80]}",
        details={
            "category": payload.category,
            "subject": subject_clean,
            "attachment_count": len(attachment_items),
            "attachment_names": [a.filename for a in attachment_items],
        },
    )
    db.commit()
    sent = SupportTicketSent()
    if attachment_items:
        sent = SupportTicketSent(
            message=(
                f"{sent.message} {len(attachment_items)} imagem(ns) foram anexadas ao e-mail enviado ao suporte."
            ),
        )
    return sent


@router.post("/auth/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    user = db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário não encontrado")
    if not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Senha atual incorreta")
    user.hashed_password = get_password_hash(payload.new_password)
    db.commit()


@router.get("/therapists", response_model=list[UserRead])
def list_therapists(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[UserRead]:
    rows = list(
        db.scalars(
            select(User)
            .where(User.is_active.is_(True), User.role == UserRole.therapist)
            .order_by(User.full_name)
        ).all()
    )
    return [serialize_user_read(row, include_templates=False) for row in rows]


@router.get("/users", response_model=list[UserAdminRead])
def list_users_admin(
    db: Session = Depends(get_db),
    _: User = Depends(require_staff_admin),
) -> list[User]:
    return list(db.scalars(select(User).order_by(User.full_name)).all())


@router.post("/users", response_model=UserAdminRead, status_code=status.HTTP_201_CREATED)
def create_user_admin(
    payload: UserAdminCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_staff_admin),
) -> User:
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="E-mail já cadastrado")
    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        hashed_password=get_password_hash(payload.password),
        role=payload.role,
        calendar_color=payload.calendar_color,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserAdminRead)
def update_user_admin(
    user_id: int,
    payload: UserAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_admin),
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado")
    data = payload.model_dump(exclude_unset=True)
    new_password = data.pop("new_password", None)
    if data.get("is_active") is False and user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é possível desativar a própria conta",
        )
    if new_password is not None:
        user.hashed_password = get_password_hash(new_password)
    if "full_name" in data and data["full_name"] is not None:
        data["full_name"] = data["full_name"].strip()
    for key, value in data.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user


@router.get("/services", response_model=list[ServiceRead])
def list_services(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    include_inactive: bool = Query(default=False),
) -> list[Service]:
    stmt = select(Service).order_by(Service.sort_order.asc(), Service.title.asc())
    if not include_inactive:
        stmt = stmt.where(Service.is_active.is_(True))
    return list(db.scalars(stmt).all())


@router.post("/services", response_model=ServiceRead, status_code=status.HTTP_201_CREATED)
def create_service(
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Service:
    title = payload.title.strip()
    existing = db.scalar(select(Service).where(Service.title == title))
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Já existe serviço com este nome")
    service = Service(
        title=title,
        category=payload.category.strip(),
        default_duration_minutes=payload.default_duration_minutes,
        is_active=payload.is_active,
        sort_order=payload.sort_order,
    )
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.patch("/services/{service_id}", response_model=ServiceRead)
def update_service(
    service_id: int,
    payload: ServiceUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Service:
    service = db.get(Service, service_id)
    if service is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Serviço não encontrado")
    data = payload.model_dump(exclude_unset=True)
    if "title" in data and data["title"] is not None:
        title = data["title"].strip()
        conflict = db.scalar(select(Service).where(Service.title == title, Service.id != service_id))
        if conflict is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Já existe serviço com este nome")
        data["title"] = title
    if "category" in data and data["category"] is not None:
        data["category"] = data["category"].strip()
    for key, value in data.items():
        setattr(service, key, value)
    db.commit()
    db.refresh(service)
    return service


@router.delete("/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_service(
    service_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> None:
    service = db.get(Service, service_id)
    if service is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Serviço não encontrado")
    service.is_active = False
    db.commit()


@router.get("/clients/birthdays", response_model=list[ClientRead])
def list_client_birthdays(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    month: int | None = Query(default=None, ge=1, le=12),
) -> list[Client]:
    target_month = month if month is not None else date.today().month
    stmt = (
        select(Client)
        .where(Client.birth_date.isnot(None), extract("month", Client.birth_date) == target_month)
        .order_by(extract("day", Client.birth_date), Client.full_name)
    )
    return list(db.scalars(stmt).all())


@router.get("/clients", response_model=list[ClientRead])
def get_clients(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[Client]:
    return list(db.scalars(select(Client).order_by(Client.full_name)).all())


@router.get("/clients/recent", response_model=list[ClientRead])
def get_recent_clients(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    limit: int = Query(default=8, ge=1, le=20),
) -> list[Client]:
    return list_recent_clients(db, limit=limit)


@router.post("/clients", response_model=ClientRead, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Client:
    data = payload.model_dump()
    data["full_name"] = data["full_name"].strip()
    data["phone"] = data["phone"].strip()
    if data.get("email") is not None:
        try:
            data["email"] = normalize_email_field(data["email"])
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    assert_client_identity_available(
        db,
        phone=data["phone"],
        email=data.get("email"),
    )
    client = Client(**data)
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


@router.get("/clients/import/template")
def download_client_import_template(_: User = Depends(get_current_user)) -> Response:
    return Response(
        content=IMPORT_TEMPLATE_CSV.encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="modelo-importacao-clientes.csv"'},
    )


@router.get("/clients/export")
def export_clients_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    clients = list(db.scalars(select(Client).order_by(Client.full_name)).all())
    filename = f"clientes-{date.today().isoformat()}.csv"
    record_audit(
        db,
        user=current_user,
        action="clients.export",
        summary=f"Exportou {len(clients)} cliente(s) em CSV",
        details={"count": len(clients)},
    )
    db.commit()
    return Response(
        content=clients_export_csv(clients).encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/clients/import", response_model=ClientImportResult)
async def import_clients(
    file: UploadFile = File(...),
    dry_run: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ClientImportResult:
    filename = file.filename or ""
    content = await file.read()
    try:
        result = import_clients_from_file(db=db, content=content, filename=filename, dry_run=dry_run)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    if not dry_run and result.created > 0:
        record_audit(
            db,
            user=current_user,
            action="clients.import",
            summary=f"Importou {result.created} cliente(s) de planilha",
            details={
                "filename": filename,
                "created": result.created,
                "skipped": result.skipped,
                "failed": result.failed,
            },
        )
        db.commit()
    return result


@router.get("/clients/{client_id}", response_model=ClientRead)
def get_client(
    client_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Client:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    return client


@router.patch("/clients/{client_id}", response_model=ClientRead)
def update_client(
    client_id: int,
    payload: ClientUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Client:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data and data["full_name"] is not None:
        data["full_name"] = data["full_name"].strip()
    if "phone" in data and data["phone"] is not None:
        data["phone"] = data["phone"].strip()
    if "email" in data:
        email = data["email"]
        if isinstance(email, str) and email.strip():
            try:
                data["email"] = normalize_email_field(email)
            except ValueError as exc:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
        else:
            data["email"] = None
    merged_phone = data.get("phone", client.phone)
    merged_email = data["email"] if "email" in data else client.email
    assert_client_identity_available(
        db,
        phone=merged_phone,
        email=merged_email,
        exclude_id=client_id,
    )
    if "notes" in data:
        notes = data["notes"]
        data["notes"] = notes.strip() if isinstance(notes, str) and notes.strip() else None
    for key, value in data.items():
        setattr(client, key, value)
    db.commit()
    db.refresh(client)
    return client


@router.delete("/clients/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    appt_count = db.scalar(
        select(func.count()).select_from(Appointment).where(Appointment.client_id == client_id)
    )
    if appt_count and appt_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cliente possui agendamentos. Não é possível excluir o cadastro.",
        )
    client_name = client.full_name
    db.delete(client)
    record_audit(
        db,
        user=current_user,
        action="clients.delete",
        summary=f"Excluiu o cliente {client_name}",
        details={"client_id": client_id, "client_name": client_name},
    )
    db.commit()


@router.get("/clients/{client_id}/anamnesis-hints", response_model=ClientAnamnesisHintsRead)
def get_client_anamnesis_hints(
    client_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> ClientAnamnesisHintsRead:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    hints = anamnesis_hints_for_client(db, client_id)
    return ClientAnamnesisHintsRead(
        has_anamnesis=hints.has_anamnesis,
        has_contraindications=hints.has_contraindications,
    )


@router.get("/clients/{client_id}/anamneses", response_model=list[AnamnesisRead])
def list_anamneses(
    client_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[Anamnesis]:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    rows = db.scalars(
        select(Anamnesis).where(Anamnesis.client_id == client_id).order_by(Anamnesis.submitted_at.desc())
    )
    return list(rows)


@router.post("/clients/{client_id}/anamneses", response_model=AnamnesisRead, status_code=status.HTTP_201_CREATED)
def create_anamnesis(
    client_id: int,
    payload: AnamnesisCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Anamnesis:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    record = Anamnesis(client_id=client_id, created_by_user_id=current_user.id, **payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/reports/month-summary", response_model=MonthSummary)
def get_month_summary(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    year: int = Query(ge=2020, le=2100),
    month: int = Query(ge=1, le=12),
) -> MonthSummary:
    return month_summary(db, year=year, month=month)


@router.get("/reports/appointments-export")
def export_month_appointments_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    year: int = Query(..., ge=2000, le=2100),
    month: int = Query(..., ge=1, le=12),
    therapist_id: int | None = Query(default=None),
    status: AppointmentStatus | None = Query(default=None),
) -> Response:
    rows = appointments_in_month_query(
        db,
        year=year,
        month=month,
        therapist_id=therapist_id,
        status=status,
    )
    name_parts = [f"agendamentos-{year}-{month:02d}"]
    if therapist_id is not None:
        name_parts.append(f"profissional-{therapist_id}")
    if status is not None:
        name_parts.append(status.value)
    filename = "-".join(name_parts) + ".csv"
    record_audit(
        db,
        user=current_user,
        action="reports.appointments_export",
        summary=f"Exportou {len(rows)} agendamento(s) do mês em CSV",
        details={
            "year": year,
            "month": month,
            "therapist_id": therapist_id,
            "status": status.value if status else None,
            "count": len(rows),
        },
    )
    db.commit()
    return Response(
        content=appointments_export_csv(rows).encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/reports/clients-return", response_model=ClientsReturnListResponse)
def get_clients_return_list(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    months_without_visit: int = Query(default=3, ge=1, le=24),
    limit: int = Query(default=200, ge=1, le=500),
) -> ClientsReturnListResponse:
    clients = clients_return_list(db, months_without_visit=months_without_visit, limit=limit)
    return ClientsReturnListResponse(months_without_visit=months_without_visit, clients=clients)


@router.get("/audit-logs", response_model=list[AuditLogRead])
def get_audit_logs(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    action_prefix: str | None = Query(default=None, max_length=64),
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
) -> list[AuditLogRead]:
    prefix = normalize_action_prefix(action_prefix)
    if action_prefix is not None and action_prefix.strip() and prefix is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Filtro de ação inválido")
    if from_date is not None and to_date is not None and from_date > to_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A data inicial deve ser anterior ou igual à data final",
        )
    return list_audit_logs(
        db,
        limit=limit,
        offset=offset,
        action_prefix=prefix,
        from_date=from_date,
        to_date=to_date,
    )


@router.get("/appointments", response_model=list[AppointmentRead])
def get_appointments(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    from_: datetime | None = Query(default=None, alias="from"),
    to: datetime | None = Query(default=None),
    therapist_id: int | None = Query(default=None),
    client_id: int | None = Query(default=None),
) -> list[AppointmentRead]:
    return list_appointments_in_range(db, from_, to, therapist_id, client_id)


@router.get("/appointments/{appointment_id}", response_model=AppointmentRead)
def get_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> AppointmentRead:
    appointment = db.scalar(
        select(Appointment)
        .where(Appointment.id == appointment_id)
        .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
    )
    if appointment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agendamento não encontrado")
    return serialize_appointment_from_db(db, appointment)


@router.post("/appointments", response_model=AppointmentRead, status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AppointmentRead:
    client = db.get(Client, payload.client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    therapist = get_clinical_professional(db, payload.therapist_id)

    conflict = find_therapist_conflict(db, payload.therapist_id, payload.starts_at, payload.duration_minutes)
    if conflict is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Já existe agendamento neste horário para esta profissional",
        )

    appt_data = payload.model_dump()
    appt_data["starts_at"] = to_clinic_naive(payload.starts_at)
    if not appt_data.get("calendar_color"):
        appt_data["calendar_color"] = therapist.calendar_color
    appointment = Appointment(**appt_data)
    db.add(appointment)
    db.flush()
    client_name = client.full_name
    record_audit(
        db,
        user=current_user,
        action="appointments.create",
        summary=f"Agendou {client_name} em {appointment.starts_at.strftime('%d/%m/%Y %H:%M')}",
        details={
            "appointment_id": appointment.id,
            "client_id": appointment.client_id,
            "therapist_id": appointment.therapist_id,
            "status": appointment.status.value,
        },
    )
    db.commit()
    db.refresh(appointment)
    loaded = db.scalar(
        select(Appointment)
        .where(Appointment.id == appointment.id)
        .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
    )
    assert loaded is not None
    return serialize_appointment_from_db(db, loaded)


@router.post("/appointments/series", response_model=AppointmentSeriesResult, status_code=status.HTTP_201_CREATED)
def create_appointment_series(
    payload: AppointmentSeriesCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AppointmentSeriesResult:
    client = db.get(Client, payload.client_id)
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    therapist = get_clinical_professional(db, payload.therapist_id)

    base = AppointmentCreate(**payload.model_dump(exclude={"weekly_occurrences"}))
    created_rows, skipped = create_weekly_appointment_series(
        db,
        base,
        payload.weekly_occurrences,
        therapist,
    )
    if not created_rows:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Nenhum horário da série pôde ser criado (todos em conflito)",
        )
    record_audit(
        db,
        user=current_user,
        action="appointments.series",
        summary=f"Criou série semanal com {len(created_rows)} agendamento(s)",
        details={
            "created": len(created_rows),
            "skipped": len(skipped),
            "client_id": payload.client_id,
            "weekly_occurrences": payload.weekly_occurrences,
        },
    )
    db.commit()
    series_hints = anamnesis_hints_for_client(db, payload.client_id)
    return AppointmentSeriesResult(
        created=[serialize_appointment(row, anamnesis_hints=series_hints) for row in created_rows],
        skipped=skipped,
    )


@router.patch("/appointments/{appointment_id}", response_model=AppointmentRead)
def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AppointmentRead:
    appointment = db.scalar(
        select(Appointment)
        .where(Appointment.id == appointment_id)
        .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
    )
    if appointment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agendamento não encontrado")

    old_status = appointment.status
    client_name = appointment.client.full_name if appointment.client else "Cliente"
    data = payload.model_dump(exclude_unset=True)
    if "client_id" in data and db.get(Client, data["client_id"]) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente não encontrado")
    if "therapist_id" in data and data["therapist_id"] is not None:
        get_clinical_professional(db, data["therapist_id"])

    if "starts_at" in data and data["starts_at"] is not None:
        data["starts_at"] = to_clinic_naive(data["starts_at"])
    for key, value in data.items():
        setattr(appointment, key, value)
    if appointment.is_courtesy:
        appointment.is_paid = False

    if appointment.status != AppointmentStatus.cancelled:
        conflict = find_therapist_conflict(
            db,
            appointment.therapist_id,
            appointment.starts_at,
            appointment.duration_minutes,
            exclude_appointment_id=appointment.id,
        )
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Já existe agendamento neste horário para esta profissional",
            )

    new_status = appointment.status
    if "status" in data and new_status != old_status:
        if new_status == AppointmentStatus.cancelled:
            audit_action = "appointments.cancel"
            audit_summary = f"Cancelou agendamento de {client_name}"
        elif new_status == AppointmentStatus.completed:
            audit_action = "appointments.complete"
            audit_summary = f"Marcou como realizado: {client_name}"
        elif new_status == AppointmentStatus.confirmed:
            audit_action = "appointments.confirm"
            audit_summary = f"Confirmou agendamento de {client_name}"
        else:
            audit_action = "appointments.update"
            audit_summary = f"Alterou status do agendamento de {client_name}"
    else:
        audit_action = "appointments.update"
        audit_summary = f"Editou agendamento de {client_name}"

    record_audit(
        db,
        user=current_user,
        action=audit_action,
        summary=audit_summary,
        details={
            "appointment_id": appointment.id,
            "client_id": appointment.client_id,
            "therapist_id": appointment.therapist_id,
            "old_status": old_status.value,
            "new_status": new_status.value,
            "fields": sorted(data.keys()),
        },
    )
    db.commit()
    db.refresh(appointment)
    return serialize_appointment_from_db(db, appointment)


@router.delete("/appointments/{appointment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    appointment = db.scalar(
        select(Appointment)
        .where(Appointment.id == appointment_id)
        .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
    )
    if appointment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agendamento não encontrado")

    require_appointment_delete_access(current_user, appointment.therapist_id)

    client_name = appointment.client.full_name if appointment.client else "Cliente"
    starts_label = appointment.starts_at.strftime("%d/%m/%Y %H:%M")
    audit_details = {
        "appointment_id": appointment.id,
        "client_id": appointment.client_id,
        "client_name": client_name,
        "therapist_id": appointment.therapist_id,
        "therapist_name": appointment.therapist.full_name if appointment.therapist else None,
        "deleted_by_user_id": current_user.id,
        "deleted_by_user_name": current_user.full_name,
        "starts_at": appointment.starts_at.isoformat(),
        "service_name": appointment.service_name,
        "status": appointment.status.value,
    }
    record_audit(
        db,
        user=current_user,
        action="appointments.delete",
        summary=f"Excluiu agendamento de {client_name} em {starts_label}",
        details=audit_details,
    )
    db.delete(appointment)
    db.commit()
