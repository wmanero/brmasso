from __future__ import annotations

import csv
import io
from calendar import monthrange
from datetime import date, datetime, timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models import Appointment, AppointmentStatus, Client, UserRole
from app.services import auto_complete_past_appointments

_STATUS_CSV_LABELS: dict[AppointmentStatus, str] = {
    AppointmentStatus.scheduled: "Agendado",
    AppointmentStatus.confirmed: "Confirmado",
    AppointmentStatus.completed: "Realizado",
    AppointmentStatus.cancelled: "Cancelado",
}


def month_range(year: int, month: int) -> tuple[datetime, datetime]:
    last_day = monthrange(year, month)[1]
    start = datetime(year, month, 1, 0, 0, 0)
    end = datetime(year, month, last_day, 23, 59, 59)
    return start, end


def month_summary(db: Session, *, year: int, month: int) -> dict:
    auto_complete_past_appointments(db)
    start, end = month_range(year, month)
    rows = db.scalars(
        select(Appointment)
        .where(Appointment.starts_at >= start, Appointment.starts_at <= end)
        .options(joinedload(Appointment.therapist))
    ).all()

    totals = {
        "scheduled": 0,
        "confirmed": 0,
        "completed": 0,
        "cancelled": 0,
    }
    by_therapist: dict[int, dict] = {}

    for appt in rows:
        totals[appt.status.value] += 1
        if appt.therapist is not None and appt.therapist.role != UserRole.therapist:
            continue
        tid = appt.therapist_id
        if tid not in by_therapist:
            by_therapist[tid] = {
                "therapist_id": tid,
                "therapist_name": appt.therapist.full_name if appt.therapist else "?",
                "scheduled": 0,
                "confirmed": 0,
                "completed": 0,
                "cancelled": 0,
                "total": 0,
            }
        bucket = by_therapist[tid]
        bucket[appt.status.value] += 1
        bucket["total"] += 1

    birthday_count = db.scalar(
        select(func.count())
        .select_from(Client)
        .where(
            Client.birth_date.is_not(None),
            func.extract("month", Client.birth_date) == month,
        )
    )

    therapists_sorted = sorted(by_therapist.values(), key=lambda x: x["therapist_name"].lower())
    total_sessions = sum(totals.values())

    return {
        "year": year,
        "month": month,
        "totals": totals,
        "total_appointments": total_sessions,
        "by_therapist": therapists_sorted,
        "birthdays_in_month": int(birthday_count or 0),
    }


def clients_return_list(
    db: Session,
    *,
    months_without_visit: int = 3,
    limit: int = 200,
) -> list[dict]:
    auto_complete_past_appointments(db)
    if months_without_visit < 1:
        months_without_visit = 1
    cutoff = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(
        days=months_without_visit * 30
    )

    last_completed = (
        select(
            Appointment.client_id.label("client_id"),
            func.max(Appointment.starts_at).label("last_completed_at"),
        )
        .where(Appointment.status == AppointmentStatus.completed)
        .group_by(Appointment.client_id)
        .subquery()
    )

    future_active = (
        select(Appointment.client_id)
        .where(
            Appointment.status.in_([AppointmentStatus.scheduled, AppointmentStatus.confirmed]),
            Appointment.starts_at >= datetime.now().replace(hour=0, minute=0, second=0, microsecond=0),
        )
        .distinct()
        .subquery()
    )

    stmt = (
        select(Client, last_completed.c.last_completed_at)
        .outerjoin(last_completed, Client.id == last_completed.c.client_id)
        .where(
            ~Client.id.in_(select(future_active.c.client_id)),
            or_(
                last_completed.c.last_completed_at.is_(None),
                last_completed.c.last_completed_at < cutoff,
            ),
        )
        .order_by(last_completed.c.last_completed_at.asc().nullsfirst(), Client.full_name.asc())
        .limit(limit)
    )

    out: list[dict] = []
    today = date.today()
    for client, last_at in db.execute(stmt).all():
        if last_at is None:
            days_since = None
        else:
            days_since = (today - last_at.date()).days
        out.append(
            {
                "client_id": client.id,
                "full_name": client.full_name,
                "phone": client.phone,
                "email": client.email,
                "last_completed_at": last_at,
                "days_since_last_visit": days_since,
                "never_completed": last_at is None,
            }
        )
    return out


def appointments_in_month_query(
    db: Session,
    *,
    year: int,
    month: int,
    therapist_id: int | None = None,
    status: AppointmentStatus | None = None,
) -> list[Appointment]:
    auto_complete_past_appointments(db)
    start, end = month_range(year, month)
    stmt = (
        select(Appointment)
        .where(Appointment.starts_at >= start, Appointment.starts_at <= end)
        .options(joinedload(Appointment.client), joinedload(Appointment.therapist))
        .order_by(Appointment.starts_at.asc())
    )
    if therapist_id is not None:
        stmt = stmt.where(Appointment.therapist_id == therapist_id)
    if status is not None:
        stmt = stmt.where(Appointment.status == status)
    return list(db.scalars(stmt).all())


def appointments_export_csv(appointments: list[Appointment]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
    writer.writerow(
        [
            "Data",
            "Hora",
            "Cliente",
            "Profissional",
            "Serviço",
            "Duração (min)",
            "Status",
            "Cortesia",
            "Pago",
            "Observações",
        ]
    )
    for appt in appointments:
        starts = appt.starts_at
        client_name = appt.client.full_name if appt.client else ""
        therapist_name = appt.therapist.full_name if appt.therapist else ""
        notes = (appt.notes or "").replace("\r\n", " ").replace("\n", " ")
        writer.writerow(
            [
                starts.strftime("%d/%m/%Y"),
                starts.strftime("%H:%M"),
                client_name,
                therapist_name,
                appt.service_name,
                appt.duration_minutes,
                _STATUS_CSV_LABELS.get(appt.status, appt.status.value),
                "Sim" if appt.is_courtesy else "Não",
                "Sim" if appt.is_paid and not appt.is_courtesy else "Não",
                notes,
            ]
        )
    return buffer.getvalue()