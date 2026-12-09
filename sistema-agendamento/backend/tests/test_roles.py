from __future__ import annotations

from app.models import User, UserRole
from app.roles import can_delete_appointment


def _user(role: UserRole, user_id: int) -> User:
    return User(
        id=user_id,
        email=f"{role.value}@test.local",
        full_name="Test",
        hashed_password="hash",
        role=role,
        calendar_color="#000000",
        is_active=True,
    )


def test_can_delete_own_appointment_as_therapist():
    therapist = _user(UserRole.therapist, 2)
    assert can_delete_appointment(therapist, 2) is True
    assert can_delete_appointment(therapist, 3) is False


def test_can_delete_any_as_ti():
    ti = _user(UserRole.ti, 99)
    assert can_delete_appointment(ti, 1) is True