from __future__ import annotations

from app.core.config import get_settings


def test_health(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_login_invalid(client):
    response = client.post("/api/v1/auth/login", json={"email": "x@y.com", "password": "wrong"})
    assert response.status_code == 401


def test_login_seed_therapist(client):
    settings = get_settings()
    response = client.post(
        "/api/v1/auth/login",
        json={"email": settings.therapist_1_email, "password": settings.therapist_1_password},
    )
    assert response.status_code == 200
    assert response.json()["access_token"]