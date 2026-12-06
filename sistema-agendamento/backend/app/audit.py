from __future__ import annotations

import json
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuditLog, User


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


def list_audit_logs(db: Session, *, limit: int = 100, offset: int = 0) -> list[AuditLog]:
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)
    return list(db.scalars(stmt).all())