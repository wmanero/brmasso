from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import User, UserRole


def is_clinical_professional(user: User | None) -> bool:
    return user is not None and user.is_active and user.role == UserRole.therapist


def is_staff_admin(user: User | None) -> bool:
    """TI / admin: acesso amplo ao sistema, sem aparecer como profissional de agenda."""
    if user is None or not user.is_active:
        return False
    return user.role in (UserRole.ti, UserRole.admin)


def get_clinical_professional(db: Session, therapist_id: int) -> User:
    user = db.get(User, therapist_id)
    if not is_clinical_professional(user):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profissional não encontrado")
    return user