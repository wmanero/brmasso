"""Configuração do pytest — variáveis de ambiente antes de importar o app."""

from __future__ import annotations

import os

os.environ.setdefault("SECRET_KEY", "pytest-secret-key")
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["DISABLE_AUTO_COMPLETE_LOOP"] = "1"

from app.core.config import get_settings

get_settings.cache_clear()

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.db.session as db_session
from app.core.security import get_password_hash
from app.db.schema_patches import ensure_optional_columns
from app.db.session import Base
from app.models import User, UserRole
from app.services import ensure_seed_services, ensure_seed_users

db_session.engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
db_session.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=db_session.engine)

import pytest
from fastapi.testclient import TestClient

from app.db.session import get_db
from app.main import app

TI_TEST_EMAIL = "ti@example.test"
TI_TEST_PASSWORD = "ti-test-pass"


def _reset_database() -> None:
    Base.metadata.drop_all(bind=db_session.engine)
    Base.metadata.create_all(bind=db_session.engine)
    ensure_optional_columns(db_session.engine)
    with db_session.SessionLocal() as db:
        ensure_seed_users(db)
        ensure_seed_services(db)
        if db.scalar(select(User).where(User.email == TI_TEST_EMAIL)) is None:
            db.add(
                User(
                    email=TI_TEST_EMAIL,
                    full_name="TI Teste",
                    hashed_password=get_password_hash(TI_TEST_PASSWORD),
                    role=UserRole.ti,
                    calendar_color="#111827",
                )
            )
            db.commit()


@pytest.fixture()
def client() -> TestClient:
    _reset_database()

    def override_get_db():
        db = db_session.SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()