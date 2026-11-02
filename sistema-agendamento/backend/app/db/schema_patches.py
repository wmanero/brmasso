from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def ensure_optional_columns(engine: Engine) -> None:
    """Adiciona colunas novas em bancos ja existentes (create_all nao altera tabelas)."""
    insp = inspect(engine)
    if "users" not in insp.get_table_names():
        return
    cols = {c["name"] for c in insp.get_columns("users")}
    if "whatsapp_phone" not in cols:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE users ADD COLUMN whatsapp_phone VARCHAR(30)"))

    if "clients" not in insp.get_table_names():
        return
    client_cols = {c["name"] for c in insp.get_columns("clients")}
    if "birth_date" not in client_cols:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE clients ADD COLUMN birth_date DATE"))
