from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.audit import record_system_audit
from app.core.datetime_utils import clinic_now_naive, coerce_for_compare, to_clinic_naive
from app.core.security import get_password_hash
from app.models import Anamnesis, Appointment, AppointmentStatus, Client, Service, User, UserRole
from app.schemas import AppointmentCreate, AppointmentRead, AppointmentSeriesSkip, UserRead
from app.whatsapp_templates import resolve_whatsapp_templates


@dataclass(frozen=True)
class ClientAnamnesisHints:
    has_anamnesis: bool
    has_contraindications: bool


def serialize_user_read(user: User, *, include_templates: bool = False) -> UserRead:
    return UserRead(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        calendar_color=user.calendar_color,
        whatsapp_phone=user.whatsapp_phone,
        whatsapp_templates=resolve_whatsapp_templates(user.whatsapp_templates)
        if include_templates
        else None,
    )


def ensure_seed_users(db: Session) -> None:
    """Cria as duas contas iniciais somente se o banco ainda nao tiver usuarios.

    Depois disso, login, agenda e profissionais vêm exclusivamente da tabela `users`.
    """
    total = db.scalar(select(func.count()).select_from(User)) or 0
    if total > 0:
        return

    settings = get_settings()
    seed = [
        (
            settings.therapist_1_email,
            settings.therapist_1_password,
            settings.therapist_1_name,
            settings.therapist_1_color,
        ),
        (
            settings.therapist_2_email,
            settings.therapist_2_password,
            settings.therapist_2_name,
            settings.therapist_2_color,
        ),
    ]
    for email, password, name, color in seed:
        db.add(
            User(
                email=email,
                full_name=name,
                hashed_password=get_password_hash(password),
                role=UserRole.therapist,
                calendar_color=color,
            )
        )
    db.commit()


# Titulos alinhados ao catalogo inicial da landing (services-data.js).
_SEED_SERVICES: list[tuple[str, str, int, int]] = [
    ("Massagem Relaxante", "massagens", 50, 10),
    ("Massagem Terapêutica", "massagens", 50, 20),
    ("Quick Massage", "massagens", 30, 30),
    ("Pedras Quentes", "massagens", 50, 40),
    ("Drenagem Linfática", "terapias", 50, 50),
    ("Shiatsu", "terapias", 50, 60),
    ("Liberação Miofascial", "terapias", 50, 70),
    ("Quiroterapia", "terapias", 50, 80),
    ("Reflexologia", "relaxamento", 40, 90),
    ("Bioenergética", "relaxamento", 50, 100),
    ("SPA dos Pés", "relaxamento", 40, 110),
]


def ensure_seed_services(db: Session) -> None:
    total = db.scalar(select(func.count()).select_from(Service)) or 0
    if total > 0:
        return
    for title, category, duration, sort_order in _SEED_SERVICES:
        db.add(
            Service(
                title=title,
                category=category,
                default_duration_minutes=duration,
                sort_order=sort_order,
                is_active=True,
            )
        )
    db.commit()


AUTO_COMPLETE_AFTER_START = timedelta(hours=1)

_ACTIVE_AUTO_COMPLETE_STATUSES = frozenset(
    {AppointmentStatus.scheduled, AppointmentStatus.confirmed}
)


def appointment_end(starts_at: datetime, duration_minutes: int) -> datetime:
    return starts_at + timedelta(minutes=duration_minutes)


def auto_complete_past_appointments(db: Session) -> int:
    """Marca como realizado agendamentos ativos 1h+ após o horário marcado."""
    now = clinic_now_naive()
    cutoff = now - AUTO_COMPLETE_AFTER_START
    rows = db.scalars(
        select(Appointment)
        .where(
            Appointment.status.in_(_ACTIVE_AUTO_COMPLETE_STATUSES),
            Appointment.starts_at < cutoff,
        )
        .options(joinedload(Appointment.client))
    ).all()
    if not rows:
        return 0

    for appointment in rows:
        old_status = appointment.status
        appointment.status = AppointmentStatus.completed
        client_name = appointment.client.full_name if appointment.client else "Cliente"
        record_system_audit(
            db,
            action="appointments.auto_complete",
            summary=f"Marcou como realizado automaticamente: {client_name}",
            details={
                "appointment_id": appointment.id,
                "client_id": appointment.client_id,
                "therapist_id": appointment.therapist_id,
                "starts_at": appointment.starts_at.isoformat(),
                "old_status": old_status.value,
                "new_status": AppointmentStatus.completed.value,
                "rule": "starts_at + 1h",
            },
        )
    db.commit()
    return len(rows)


def intervals_overlap(start_a: datetime, end_a: datetime, start_b: datetime, end_b: datetime) -> bool:
    start_a, start_b = coerce_for_compare(start_a, start_b)
    end_a, end_b = coerce_for_compare(end_a, end_b)
    return start_a < end_b and start_b < end_a


def find_therapist_conflict(
    db: Session,
    therapist_id: int,
    starts_at: datetime,
    duration_minutes: int,
    exclude_appointment_id: int | None = None,
) -> Appointment | None:
    starts_at = to_clinic_naive(starts_at)
    end_at = appointment_end(starts_at, duration_minutes)
    stmt = (
        select(Appointment)
        .where(
            Appointment.therapist_id == therapist_id,
            Appointment.status != AppointmentStatus.cancelled,
        )
        .options(joinedload(Appointment.client))
    )
    for other in db.scalars(stmt):
        if exclude_appointment_id is not None and other.id == exclude_appointment_id:
            continue
        other_end = appointment_end(other.starts_at, other.duration_minutes)
        if intervals_overlap(starts_at, end_at, other.starts_at, other_end):
            return other
    return None


def resolve_appointment_calendar_color(appointment: Appointment) -> str:
    if appointment.calendar_color:
        return appointment.calendar_color
    if appointment.therapist and appointment.therapist.calendar_color:
        return appointment.therapist.calendar_color
    return "#6366f1"


def latest_anamnesis_hints_for_clients(db: Session, client_ids: set[int]) -> dict[int, ClientAnamnesisHints]:
    if not client_ids:
        return {}
    rows = db.scalars(
        select(Anamnesis)
        .where(Anamnesis.client_id.in_(client_ids))
        .order_by(Anamnesis.client_id.asc(), Anamnesis.submitted_at.desc())
    ).all()
    hints: dict[int, ClientAnamnesisHints] = {}
    for row in rows:
        if row.client_id in hints:
            continue
        has_contra = bool(row.contraindications and row.contraindications.strip())
        hints[row.client_id] = ClientAnamnesisHints(has_anamnesis=True, has_contraindications=has_contra)
    return hints


def serialize_appointment_from_db(db: Session, appointment: Appointment) -> AppointmentRead:
    hints = anamnesis_hints_for_client(db, appointment.client_id)
    return serialize_appointment(appointment, anamnesis_hints=hints)


def anamnesis_hints_for_client(db: Session, client_id: int) -> ClientAnamnesisHints:
    latest = db.scalar(
        select(Anamnesis)
        .where(Anamnesis.client_id == client_id)
        .order_by(Anamnesis.submitted_at.desc())
        .limit(1)
    )
    if latest is None:
        return ClientAnamnesisHints(has_anamnesis=False, has_contraindications=False)
    has_contra = bool(latest.contraindications and latest.contraindications.strip())
    return ClientAnamnesisHints(has_anamnesis=True, has_contraindications=has_contra)


def serialize_appointment(
    appointment: Appointment,
    *,
    anamnesis_hints: ClientAnamnesisHints | None = None,
) -> AppointmentRead:
    hints = anamnesis_hints or ClientAnamnesisHints(False, False)
    return AppointmentRead(
        id=appointment.id,
        client_id=appointment.client_id,
        therapist_id=appointment.therapist_id,
        service_name=appointment.service_name,
        starts_at=appointment.starts_at,
        duration_minutes=appointment.duration_minutes,
        status=appointment.status,
        notes=appointment.notes,
        is_courtesy=bool(appointment.is_courtesy),
        is_paid=bool(appointment.is_paid) and not bool(appointment.is_courtesy),
        client_name=appointment.client.full_name if appointment.client else None,
        client_phone=appointment.client.phone if appointment.client else None,
        therapist_name=appointment.therapist.full_name if appointment.therapist else None,
        therapist_color=appointment.therapist.calendar_color if appointment.therapist else None,
        calendar_color=resolve_appointment_calendar_color(appointment),
        client_has_anamnesis=hints.has_anamnesis,
        client_has_contraindications=hints.has_contraindications,
    )


_NAME_FOLD_FROM = "ÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäåéèêëíìîïóòôõöúùûüçñ"
_NAME_FOLD_TO = "AAAAAAEEEEIIIIOOOOOUUUUCnaaaaaaeeeeiiiiooooouuuucn"


def fold_search_text(value: str) -> str:
    folded = unicodedata.normalize("NFD", value)
    stripped = "".join(ch for ch in folded if unicodedata.category(ch) != "Mn")
    return stripped.casefold()


def _folded_name(column):
    expr = column
    for src, dst in zip(_NAME_FOLD_FROM, _NAME_FOLD_TO, strict=True):
        expr = func.replace(expr, src, dst)
    return func.lower(expr)


def _phone_digits(column):
    expr = column
    for ch in ("(", ")", "-", " ", "+"):
        expr = func.replace(expr, ch, "")
    return expr


def search_clients(db: Session, query: str, *, limit: int, offset: int) -> tuple[list[Client], bool]:
    stmt = select(Client)
    text_q = query.strip()
    if text_q:
        folded = fold_search_text(text_q)
        digits = "".join(ch for ch in text_q if ch.isdigit())
        filters = []
        if folded:
            filters.append(_folded_name(Client.full_name).contains(folded, autoescape=True))
        if digits:
            filters.append(_phone_digits(Client.phone).contains(digits, autoescape=True))
        if filters:
            stmt = stmt.where(or_(*filters))
    stmt = stmt.order_by(_folded_name(Client.full_name).asc(), Client.id.asc()).offset(offset).limit(limit + 1)
    rows = list(db.scalars(stmt).all())
    has_more = len(rows) > limit
    return rows[:limit], has_more


def list_recent_clients(db: Session, limit: int = 8) -> list[Client]:
    last_by_client = (
        select(
            Appointment.client_id.label("client_id"),
            func.max(Appointment.starts_at).label("last_at"),
        )
        .where(Appointment.status != AppointmentStatus.cancelled)
        .group_by(Appointment.client_id)
        .subquery()
    )
    stmt = (
        select(Client)
        .join(last_by_client, Client.id == last_by_client.c.client_id)
        .order_by(last_by_client.c.last_at.desc())
        .limit(limit)
    )
    return list(db.scalars(stmt).all())


def create_weekly_appointment_series(
    db: Session,
    payload: AppointmentCreate,
    weekly_occurrences: int,
    therapist: User,
) -> tuple[list[Appointment], list[AppointmentSeriesSkip]]:
    created: list[Appointment] = []
    skipped: list[AppointmentSeriesSkip] = []
    base_data = payload.model_dump()
    first_start = to_clinic_naive(payload.starts_at)
    calendar_color = base_data.get("calendar_color") or therapist.calendar_color

    for index in range(weekly_occurrences):
        slot_start = first_start + timedelta(weeks=index)
        conflict = find_therapist_conflict(
            db,
            payload.therapist_id,
            slot_start,
            payload.duration_minutes,
        )
        if conflict is not None:
            skipped.append(
                AppointmentSeriesSkip(
                    starts_at=slot_start,
                    message="Horário ocupado para esta profissional",
                )
            )
            continue

        appointment = Appointment(
            **{
                **base_data,
                "starts_at": slot_start,
                "calendar_color": calendar_color,
            }
        )
        db.add(appointment)
        created.append(appointment)

    if created:
        db.commit()
        for appointment in created:
            db.refresh(appointment)
        ids = [a.id for a in created]
        loaded = db.scalars(
            select(Appointment)
            .where(Appointment.id.in_(ids))
            .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
            .order_by(Appointment.starts_at.asc())
        ).all()
        return list(loaded), skipped

    db.rollback()
    return [], skipped


def _serialize_appointment_rows(db: Session, rows: list[Appointment]) -> list[AppointmentRead]:
    client_ids = {row.client_id for row in rows}
    hints_map = latest_anamnesis_hints_for_clients(db, client_ids)
    empty = ClientAnamnesisHints(False, False)
    return [
        serialize_appointment(row, anamnesis_hints=hints_map.get(row.client_id, empty)) for row in rows
    ]


def list_appointments_in_range(
    db: Session,
    range_start: datetime | None,
    range_end: datetime | None,
    therapist_id: int | None = None,
    client_id: int | None = None,
) -> list[AppointmentRead]:
    auto_complete_past_appointments(db)
    stmt = select(Appointment).options(
        joinedload(Appointment.client),
        joinedload(Appointment.therapist),
    )
    if therapist_id is not None:
        stmt = stmt.where(Appointment.therapist_id == therapist_id)
    if client_id is not None:
        stmt = stmt.where(Appointment.client_id == client_id)
    if range_start is not None:
        stmt = stmt.where(Appointment.starts_at >= to_clinic_naive(range_start))
    if range_end is not None:
        stmt = stmt.where(Appointment.starts_at <= to_clinic_naive(range_end))
    stmt = stmt.order_by(Appointment.starts_at.asc())
    rows = list(db.scalars(stmt).unique().all())
    return _serialize_appointment_rows(db, rows)


def list_client_appointment_history(
    db: Session,
    client_id: int,
    *,
    therapist_id: int | None = None,
    before: datetime | None = None,
    before_id: int | None = None,
    limit: int = 40,
) -> tuple[list[AppointmentRead], bool]:
    """Sessoes de um cliente, da mais nova para a mais antiga."""
    auto_complete_past_appointments(db)
    stmt = (
        select(Appointment)
        .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
        .where(Appointment.client_id == client_id)
    )
    if therapist_id is not None:
        stmt = stmt.where(Appointment.therapist_id == therapist_id)
    if before is not None:
        cursor = to_clinic_naive(before)
        if before_id is not None:
            stmt = stmt.where(
                or_(
                    Appointment.starts_at < cursor,
                    and_(Appointment.starts_at == cursor, Appointment.id < before_id),
                )
            )
        else:
            stmt = stmt.where(Appointment.starts_at < cursor)
    stmt = stmt.order_by(Appointment.starts_at.desc(), Appointment.id.desc()).limit(limit + 1)
    rows = list(db.scalars(stmt).unique().all())
    has_more = len(rows) > limit
    return _serialize_appointment_rows(db, rows[:limit]), has_more
