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


def _widen_appointment_service_name(engine: Engine) -> None:
    """Sessoes podem ter varios servicos no mesmo texto (ex.: 'A + B')."""
    if engine.dialect.name != "postgresql":
        return
    insp = inspect(engine)
    if "appointments" not in set(insp.get_table_names()):
        return
    columns = {c["name"]: c for c in insp.get_columns("appointments")}
    column = columns.get("service_name")
    if column is None:
        return
    length = getattr(column["type"], "length", None)
    if length is None or length >= 1000:
        return
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE appointments ALTER COLUMN service_name TYPE VARCHAR(1000)"))


def _ensure_appointment_client_history_index(engine: Engine) -> None:
    """Acelera o historico de um cliente, do agendamento mais novo para o mais antigo."""
    insp = inspect(engine)
    if "appointments" not in set(insp.get_table_names()):
        return
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_appointments_client_starts "
                "ON appointments (client_id, starts_at, id)"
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
        _widen_appointment_service_name(engine)
        if "is_courtesy" not in appt_cols:
            ddl = (
                "ALTER TABLE appointments ADD COLUMN is_courtesy BOOLEAN NOT NULL DEFAULT FALSE"
                if engine.dialect.name == "postgresql"
                else "ALTER TABLE appointments ADD COLUMN is_courtesy BOOLEAN NOT NULL DEFAULT 0"
            )
            with engine.begin() as conn:
                conn.execute(text(ddl))
        _ensure_appointment_client_history_index(engine)
        if "is_paid" not in appt_cols:
            ddl = (
                "ALTER TABLE appointments ADD COLUMN is_paid BOOLEAN NOT NULL DEFAULT FALSE"
                if engine.dialect.name == "postgresql"
                else "ALTER TABLE appointments ADD COLUMN is_paid BOOLEAN NOT NULL DEFAULT 0"
            )
            with engine.begin() as conn:
                conn.execute(text(ddl))
