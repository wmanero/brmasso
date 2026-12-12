from app.core.config import get_settings
from tests.test_appointments import _auth, _create_client, _login


def test_clients_page_searches_without_accent_and_paginates(client):
    settings = get_settings()
    token = _login(client, settings.therapist_1_email, settings.therapist_1_password)
    ana = _create_client(client, token, name="Ana Pagina", phone="(11) 91111-0001")
    barbara = _create_client(client, token, name="Bárbara Pagina", phone="(11) 92222-0002")
    _create_client(client, token, name="Bia Pagina", phone="(11) 93333-0003")

    by_name = client.get("/api/v1/clients/page?q=barbara", headers=_auth(token))
    assert by_name.status_code == 200, by_name.text
    found = by_name.json()
    assert found["has_more"] is False
    assert [item["id"] for item in found["items"]] == [barbara]

    by_phone = client.get("/api/v1/clients/page?q=911110001", headers=_auth(token))
    assert by_phone.status_code == 200, by_phone.text
    phones = by_phone.json()
    assert [item["id"] for item in phones["items"]] == [ana]

    first = client.get("/api/v1/clients/page?q=pagina&limit=1&offset=0", headers=_auth(token))
    assert first.status_code == 200, first.text
    page = first.json()
    assert page["has_more"] is True
    assert page["items"][0]["full_name"] == "Ana Pagina"

    second = client.get("/api/v1/clients/page?q=pagina&limit=1&offset=1", headers=_auth(token))
    assert second.status_code == 200, second.text
    assert second.json()["items"][0]["id"] == barbara
