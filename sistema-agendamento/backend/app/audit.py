from __future__ import annotations

import json
import re
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import AuditLog, User

_ACTION_PREFIX_RE = re.compile(r"^[a-z0-9_.]+$")


def normalize_action_prefix(raw: str | None) -> str | None:
    if raw is None:
        return None
    value = raw.strip()
    if not value:
        return None
    if len(value) > 64 or not _ACTION_PREFIX_RE.fullmatch(value):
        return None
    return value


def record_audit(
    db: Session,
    *,
    user: User,
    action: str,
    summary: str,
    details: dict[str, Any] | None = None,
) -> None:
    row = AuditLog(
        user_id=user.id,
        user_name=user.full_name,
        action=action,
        summary=summary,
        details_json=json.dumps(details, ensure_ascii=False) if details else None,
    )
    db.add(row)
    db.flush()


def record_system_audit(
    db: Session,
    *,
    action: str,
    summary: str,
    details: dict[str, Any] | None = None,
) -> None:
    row = AuditLog(
        user_id=None,
        user_name="Sistema",
        action=action,
        summary=summary,
        details_json=json.dumps(details, ensure_ascii=False) if details else None,
    )
    db.add(row)
    db.flush()


def list_audit_logs(
    db: Session,
    *,
    limit: int = 100,
    offset: int = 0,
    action_prefix: str | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[AuditLog]:
    stmt = select(AuditLog)
    prefix = normalize_action_prefix(action_prefix)
    if prefix is not None:
        stmt = stmt.where(AuditLog.action.like(f"{prefix}%"))
    if from_date is not None:
        stmt = stmt.where(AuditLog.created_at >= datetime.combine(from_date, time.min))
    if to_date is not None:
        stmt = stmt.where(AuditLog.created_at <= datetime.combine(to_date, time.max))
    stmt = stmt.order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)
    return list(db.scalars(stmt).all())


def purge_audit_logs_older_than(db: Session, *, months: int = 12) -> int:
    if months < 1:
        months = 1
    cutoff = datetime.utcnow() - timedelta(days=months * 30)
    result = db.execute(delete(AuditLog).where(AuditLog.created_at < cutoff))
    db.flush()
    return int(result.rowcount or 0)