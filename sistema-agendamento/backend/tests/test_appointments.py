from __future__ import annotations

from app.core.config import get_settings
from tests.conftest import TI_TEST_EMAIL, TI_TEST_PASSWORD

FUTURE_START = "2030-06-15T10:00:00"
FUTURE_START_OVERLAP = "2030-06-15T10:30:00"


def _login(client, email: str, password: str) -> str:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["access_token"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _create_client(client, token: str, name: str = "Cliente Teste", phone: str = "(11) 98765-4321") -> int:
    response = client.post(
        "/api/v1/clients",
        headers=_auth(token),
        json={"full_name": name, "phone": phone},
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _therapist_ids(client, token: str) -> tuple[int, int]:
    response = client.get("/api/v1/therapists", headers=_auth(token))
    assert response.status_code == 200
    therapists = response.json()
    assert len(therapists) >= 2
    return therapists[0]["id"], therapists[1]["id"]


def _create_appointment(client, token: str, *, client_id: int, therapist_id: int, starts_at: str) -> int:
    response = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": therapist_id,
            "service_name": "Massagem Relaxante",
            "starts_at": starts_at,
            "duration_minutes": 60,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_conflict_same_therapist(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    client_id = _create_client(client, token)
    t1, _ = _therapist_ids(client, token)

    _create_appointment(client, token, client_id=client_id, therapist_id=t1, starts_at=FUTURE_START)
    conflict = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": t1,
            "service_name": "Massagem Relaxante",
            "starts_at": FUTURE_START_OVERLAP,
            "duration_minutes": 60,
        },
    )
    assert conflict.status_code == 409


def test_no_conflict_different_therapists(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    client_id = _create_client(client, token)
    t1, t2 = _therapist_ids(client, token)

    first = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": t1,
            "service_name": "Massagem Relaxante",
            "starts_at": FUTURE_START,
            "duration_minutes": 60,
        },
    )
    second = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": t2,
            "service_name": "Massagem Relaxante",
            "starts_at": FUTURE_START,
            "duration_minutes": 60,
        },
    )
    assert first.status_code == 201
    assert second.status_code == 201


def test_delete_own_appointment(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    me = client.get("/api/v1/auth/me", headers=_auth(token)).json()
    client_id = _create_client(client, token)
    appt_id = _create_appointment(
        client, token, client_id=client_id, therapist_id=me["id"], starts_at=FUTURE_START
    )

    deleted = client.delete(f"/api/v1/appointments/{appt_id}", headers=_auth(token))
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/appointments/{appt_id}", headers=_auth(token)).status_code == 404


def test_delete_other_therapist_forbidden(client):
    settings = get_settings()
    t1_token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    t2_token = _login(client, settings.therapist_2_email, settings.therapist_2_password)
    _, t2_id = _therapist_ids(client, t1_token)
    client_id = _create_client(client, t1_token)
    appt_id = _create_appointment(
        client, t1_token, client_id=client_id, therapist_id=t2_id, starts_at="2030-06-16T10:00:00"
    )

    forbidden = client.delete(f"/api/v1/appointments/{appt_id}", headers=_auth(t1_token))
    assert forbidden.status_code == 403


def test_delete_as_ti_and_audit(client):
    settings = get_settings()
    t1_token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    ti_token = _login(client, TI_TEST_EMAIL, TI_TEST_PASSWORD)
    me = client.get("/api/v1/auth/me", headers=_auth(t1_token)).json()
    client_id = _create_client(client, t1_token)
    appt_id = _create_appointment(
        client, t1_token, client_id=client_id, therapist_id=me["id"], starts_at="2030-06-17T10:00:00"
    )

    deleted = client.delete(f"/api/v1/appointments/{appt_id}", headers=_auth(ti_token))
    assert deleted.status_code == 204

    logs = client.get(
        "/api/v1/audit-logs",
        headers=_auth(ti_token),
        params={"action_prefix": "appointments.delete", "limit": 10},
    )
    assert logs.status_code == 200
    entries = logs.json()
    assert any(row["action"] == "appointments.delete" for row in entries)


def test_appointment_stores_multiple_services(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    client_id = _create_client(client, token)
    therapist_id, _ = _therapist_ids(client, token)
    service_name = " + ".join(["Massagem Relaxante"] * 6)
    assert len(service_name) > 120

    created = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": therapist_id,
            "service_name": service_name,
            "starts_at": "2030-06-18T10:00:00",
            "duration_minutes": 100,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["service_name"] == service_name

    too_long = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": therapist_id,
            "service_name": "A" * 1001,
            "starts_at": "2030-06-18T15:00:00",
            "duration_minutes": 50,
        },
    )
    assert too_long.status_code == 422


def test_appointment_courtesy_is_optional(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    client_id = _create_client(client, token)
    therapist_id, _ = _therapist_ids(client, token)

    created = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": therapist_id,
            "service_name": "Massagem Relaxante",
            "starts_at": "2030-06-19T10:00:00",
            "duration_minutes": 50,
            "is_courtesy": True,
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["is_courtesy"] is True
    assert body["is_paid"] is False

    cleared = client.patch(
        f"/api/v1/appointments/{body['id']}",
        headers=_auth(token),
        json={"is_courtesy": False},
    )
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["is_courtesy"] is False

    plain_id = _create_appointment(
        client, token, client_id=client_id, therapist_id=therapist_id, starts_at="2030-06-19T15:00:00"
    )
    plain = client.get(f"/api/v1/appointments/{plain_id}", headers=_auth(token))
    assert plain.status_code == 200
    assert plain.json()["is_courtesy"] is False
    assert plain.json()["is_paid"] is False


def test_paid_flag_is_cleared_when_courtesy(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    client_id = _create_client(client, token)
    therapist_id, _ = _therapist_ids(client, token)

    created = client.post(
        "/api/v1/appointments",
        headers=_auth(token),
        json={
            "client_id": client_id,
            "therapist_id": therapist_id,
            "service_name": "Massagem Relaxante",
            "starts_at": "2030-06-20T10:00:00",
            "duration_minutes": 50,
            "is_paid": True,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["is_paid"] is True

    courtesy = client.patch(
        f"/api/v1/appointments/{created.json()['id']}",
        headers=_auth(token),
        json={"is_courtesy": True, "is_paid": True},
    )
    assert courtesy.status_code == 200, courtesy.text
    assert courtesy.json()["is_courtesy"] is True
    assert courtesy.json()["is_paid"] is False


def test_appointments_can_be_filtered_by_client(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    ana = _create_client(client, token, name="Ana Filtro")
    bia = _create_client(client, token, name="Bia Filtro")
    therapist_id, _ = _therapist_ids(client, token)
    _create_appointment(
        client, token, client_id=ana, therapist_id=therapist_id, starts_at="2030-07-01T10:00:00"
    )
    _create_appointment(
        client, token, client_id=bia, therapist_id=therapist_id, starts_at="2030-07-02T11:00:00"
    )

    listed = client.get(f"/api/v1/appointments?client_id={ana}", headers=_auth(token))
    assert listed.status_code == 200, listed.text
    body = listed.json()
    assert len(body) == 1
    assert body[0]["client_id"] == ana
    assert body[0]["client_name"] == "Ana Filtro"


def test_client_history_pages_newest_first(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    ana = _create_client(client, token, name="Ana Historico", phone="(11) 90000-0001")
    bia = _create_client(client, token, name="Bia Historico", phone="(11) 90000-0002")
    therapist_id, _ = _therapist_ids(client, token)
    _create_appointment(client, token, client_id=bia, therapist_id=therapist_id, starts_at="2030-08-01T09:00:00")
    older = _create_appointment(
        client, token, client_id=ana, therapist_id=therapist_id, starts_at="2030-08-01T10:00:00"
    )
    middle = _create_appointment(
        client, token, client_id=ana, therapist_id=therapist_id, starts_at="2030-08-02T10:00:00"
    )
    newest = _create_appointment(
        client, token, client_id=ana, therapist_id=therapist_id, starts_at="2030-08-03T10:00:00"
    )

    first = client.get(
        f"/api/v1/appointments/history?client_id={ana}&limit=2",
        headers=_auth(token),
    )
    assert first.status_code == 200, first.text
    page = first.json()
    assert page["has_more"] is True
    assert [item["id"] for item in page["items"]] == [newest, middle]

    cursor = page["items"][-1]
    second = client.get(
        f"/api/v1/appointments/history?client_id={ana}&limit=2"
        f"&before={cursor['starts_at']}&before_id={cursor['id']}",
        headers=_auth(token),
    )
    assert second.status_code == 200, second.text
    rest = second.json()
    assert rest["has_more"] is False
    assert [item["id"] for item in rest["items"]] == [older]