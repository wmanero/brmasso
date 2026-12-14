from __future__ import annotations

import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Client


def phone_digits(value: str) -> str:
    return re.sub(r"\D", "", value)


def normalize_name_key(full_name: str) -> str:
    return " ".join(full_name.strip().lower().split())


def duplicate_identity(full_name: str, email: str | None) -> tuple[str, str | None]:
    normalized_email = email.strip().casefold() if email and email.strip() else None
    return (normalize_name_key(full_name), normalized_email)


def find_client_by_phone(db: Session, phone: str, *, exclude_id: int | None = None) -> Client | None:
    digits = phone_digits(phone)
    if len(digits) < 10:
        return None
    for client in db.scalars(select(Client)):
        if exclude_id is not None and client.id == exclude_id:
            continue
        if phone_digits(client.phone) == digits:
            return client
    return None


def find_client_by_email(db: Session, email: str | None, *, exclude_id: int | None = None) -> Client | None:
    if email is None or not str(email).strip():
        return None
    key = str(email).strip().casefold()
    for client in db.scalars(select(Client)):
        if exclude_id is not None and client.id == exclude_id:
            continue
        if client.email and client.email.strip().casefold() == key:
            return client
    return None


def find_client_by_name_and_email(
    db: Session,
    full_name: str,
    email: str | None,
    *,
    exclude_id: int | None = None,
) -> Client | None:
    if email is None or not str(email).strip():
        return None
    identity = duplicate_identity(full_name, str(email).strip())
    for client in db.scalars(select(Client)):
        if exclude_id is not None and client.id == exclude_id:
            continue
        if duplicate_identity(client.full_name, client.email) == identity:
            return client
    return None


def assert_client_identity_available(
    db: Session,
    *,
    phone: str,
    email: str | None,
    exclude_id: int | None = None,
) -> None:
    from fastapi import HTTPException, status

    existing_email = find_client_by_email(db, email, exclude_id=exclude_id)
    if existing_email is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Já existe um cliente cadastrado com este e-mail ({existing_email.full_name})",
        )

    existing_phone = find_client_by_phone(db, phone, exclude_id=exclude_id)
    if existing_phone is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Já existe um cliente cadastrado com este telefone ({existing_phone.full_name})",
        )