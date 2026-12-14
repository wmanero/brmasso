from __future__ import annotations

from tests.conftest import TI_TEST_EMAIL, TI_TEST_PASSWORD
from tests.test_appointments import _auth, _login


def test_create_client_rejects_duplicate_phone(client):
    token = _login(client, TI_TEST_EMAIL, TI_TEST_PASSWORD)
    payload = {"full_name": "Maria Silva", "phone": "(11) 98765-4321", "email": "maria@exemplo.com"}
    first = client.post("/api/v1/clients", headers=_auth(token), json=payload)
    assert first.status_code == 201

    second = client.post(
        "/api/v1/clients",
        headers=_auth(token),
        json={"full_name": "Maria Duplicada", "phone": "11987654321", "email": "outra@exemplo.com"},
    )
    assert second.status_code == 409
    assert "telefone" in second.json()["detail"].lower()


def test_create_client_rejects_duplicate_email(client):
    token = _login(client, TI_TEST_EMAIL, TI_TEST_PASSWORD)
    first = client.post(
        "/api/v1/clients",
        headers=_auth(token),
        json={"full_name": "João Souza", "phone": "(11) 91234-5678", "email": "joao@exemplo.com"},
    )
    assert first.status_code == 201

    second = client.post(
        "/api/v1/clients",
        headers=_auth(token),
        json={"full_name": "Outro Nome", "phone": "(11) 99876-5432", "email": "Joao@exemplo.com"},
    )
    assert second.status_code == 409
    assert "e-mail" in second.json()["detail"].lower()


def test_update_client_allows_same_record(client):
    token = _login(client, TI_TEST_EMAIL, TI_TEST_PASSWORD)
    created = client.post(
        "/api/v1/clients",
        headers=_auth(token),
        json={"full_name": "Ana Costa", "phone": "(21) 98888-7777", "email": "ana@exemplo.com"},
    )
    assert created.status_code == 201
    client_id = created.json()["id"]

    updated = client.patch(
        f"/api/v1/clients/{client_id}",
        headers=_auth(token),
        json={"notes": "Cliente VIP"},
    )
    assert updated.status_code == 200