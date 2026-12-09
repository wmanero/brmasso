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


def can_delete_appointment(user: User, therapist_id: int) -> bool:
    """Terapeuta só remove os próprios; TI/admin podem remover qualquer um."""
    if is_staff_admin(user):
        return True
    return is_clinical_professional(user) and user.id == therapist_id


def require_appointment_delete_access(user: User, therapist_id: int) -> None:
    if not can_delete_appointment(user, therapist_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sem permissão para excluir este agendamento",
        )