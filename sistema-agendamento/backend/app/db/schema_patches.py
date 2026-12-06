from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def _ensure_postgres_user_role_ti(engine: Engine) -> None:
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_enum e
                        JOIN pg_type t ON e.enumtypid = t.oid
                        WHERE t.typname = 'userrole' AND e.enumlabel = 'ti'
                    ) THEN
                        ALTER TYPE userrole ADD VALUE 'ti';
                    END IF;
                END $$;
                """
            )
        )


def ensure_optional_columns(engine: Engine) -> None:
    """Adiciona colunas novas em bancos ja existentes (create_all nao altera tabelas)."""
    _ensure_postgres_user_role_ti(engine)
    insp = inspect(engine)
    tables = set(insp.get_table_names())

    if "users" in tables:
        cols = {c["name"] for c in insp.get_columns("users")}
        if "whatsapp_phone" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE users ADD COLUMN whatsapp_phone VARCHAR(30)"))
        if "whatsapp_templates" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE users ADD COLUMN whatsapp_templates TEXT"))

    if "clients" in tables:
        client_cols = {c["name"] for c in insp.get_columns("clients")}
        if "birth_date" not in client_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE clients ADD COLUMN birth_date DATE"))

    if "appointments" in tables:
        appt_cols = {c["name"] for c in insp.get_columns("appointments")}
        if "calendar_color" not in appt_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE appointments ADD COLUMN calendar_color VARCHAR(7)"))
                conn.execute(
                    text(
                        """
                        UPDATE appointments
                        SET calendar_color = (
                            SELECT users.calendar_color FROM users
                            WHERE users.id = appointments.therapist_id
                        )
                        WHERE calendar_color IS NULL
                        """
                    )
                )
