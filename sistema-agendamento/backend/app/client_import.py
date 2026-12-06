from __future__ import annotations

import csv
import io
import re
from datetime import date, datetime
from typing import Any

from email_validator import EmailNotValidError, validate_email
from openpyxl import load_workbook
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Client
from app.schemas import ClientCreate, ClientImportIssue, ClientImportResult, ClientImportRowPreview

MAX_IMPORT_BYTES = 5 * 1024 * 1024
MAX_IMPORT_ROWS = 2000
PREVIEW_LIMIT = 10

IMPORT_TEMPLATE_CSV = (
    "nome;telefone;email;data_nascimento;observacoes\r\n"
    "Maria Silva;(11) 98765-4321;maria@exemplo.com;15/03/1990;\r\n"
    "João Souza;11912345678;;;Observação opcional\r\n"
)

HEADER_ALIASES: dict[str, str] = {
    "nome": "full_name",
    "name": "full_name",
    "full_name": "full_name",
    "nome completo": "full_name",
    "telefone": "phone",
    "phone": "phone",
    "celular": "phone",
    "whatsapp": "phone",
    "email": "email",
    "e-mail": "email",
    "data_nascimento": "birth_date",
    "data de nascimento": "birth_date",
    "nascimento": "birth_date",
    "birth_date": "birth_date",
    "observacoes": "notes",
    "observações": "notes",
    "observacao": "notes",
    "observação": "notes",
    "notes": "notes",
    "obs": "notes",
}


def phone_digits(value: str) -> str:
    return re.sub(r"\D", "", value)


def format_brazil_phone(value: str) -> str:
    digits = phone_digits(value)[:11]
    if len(digits) == 0:
        return ""
    if len(digits) <= 2:
        return f"({digits}"
    if len(digits) <= 6:
        return f"({digits[:2]}) {digits[2:]}"
    if len(digits) <= 10:
        return f"({digits[:2]}) {digits[2:6]}-{digits[6:]}"
    return f"({digits[:2]}) {digits[2:7]}-{digits[7:]}"


def format_person_name(value: str) -> str:
    return " ".join(part.capitalize() for part in value.split())


def _normalize_header(label: str) -> str:
    key = re.sub(r"\s+", " ", label.strip().lower())
    return HEADER_ALIASES.get(key, "")


def _cell_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.strftime("%d/%m/%Y")
    if isinstance(value, date):
        return value.strftime("%d/%m/%Y")
    return str(value).strip()


def normalize_email_field(value: Any) -> str | None:
    if value is None:
        return None
    s = str(value).strip()
    if s == "":
        return None
    try:
        validated = validate_email(s, check_deliverability=False)
    except EmailNotValidError as exc:
        raise ValueError("E-mail inválido") from exc
    return validated.normalized


def parse_birth_date(value: Any) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    s = str(value).strip()
    if s == "":
        return None
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    raise ValueError("Data inválida. Use DD/MM/AAAA ou AAAA-MM-DD")


def _build_header_map(headers: list[str]) -> dict[int, str]:
    column_map: dict[int, str] = {}
    for idx, header in enumerate(headers):
        canonical = _normalize_header(header)
        if canonical:
            column_map[idx] = canonical
    found = set(column_map.values())
    missing = {"full_name", "phone"} - found
    if missing:
        labels = "nome, telefone"
        raise ValueError(f"Cabeçalho inválido. Colunas obrigatórias: {labels}.")
    return column_map


def _row_dict(values: tuple[Any, ...], column_map: dict[int, str]) -> dict[str, str]:
    data: dict[str, str] = {}
    for idx, canonical in column_map.items():
        if idx < len(values):
            data[canonical] = _cell_str(values[idx])
    return data


def _is_empty_row(data: dict[str, str]) -> bool:
    return all(v == "" for v in data.values())


def _parse_table_rows(content: bytes, filename: str) -> list[tuple[int, dict[str, str]]]:
    lower = filename.lower()
    if lower.endswith(".xlsx"):
        return _parse_xlsx_rows(content)
    if lower.endswith(".csv"):
        return _parse_csv_rows(content)
    raise ValueError("Formato não suportado. Use arquivo .csv ou .xlsx.")


def _parse_csv_rows(content: bytes) -> list[tuple[int, dict[str, str]]]:
    text = content.decode("utf-8-sig")
    sample = text[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=";,")
    except csv.Error:
        dialect = csv.excel
        dialect.delimiter = ";"

    reader = csv.reader(io.StringIO(text), dialect=dialect)
    try:
        header = next(reader)
    except StopIteration as exc:
        raise ValueError("Planilha vazia.") from exc

    column_map = _build_header_map([str(h) for h in header])
    rows: list[tuple[int, dict[str, str]]] = []
    for line_no, values in enumerate(reader, start=2):
        data = _row_dict(tuple(values), column_map)
        if _is_empty_row(data):
            continue
        rows.append((line_no, data))
    return rows


def _parse_xlsx_rows(content: bytes) -> list[tuple[int, dict[str, str]]]:
    workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    try:
        sheet = workbook.active
        iterator = sheet.iter_rows(values_only=True)
        try:
            header_row = next(iterator)
        except StopIteration as exc:
            raise ValueError("Planilha vazia.") from exc

        headers = [_cell_str(h) for h in header_row]
        column_map = _build_header_map(headers)
        rows: list[tuple[int, dict[str, str]]] = []
        for line_no, values in enumerate(iterator, start=2):
            if values is None:
                continue
            data = _row_dict(values, column_map)
            if _is_empty_row(data):
                continue
            rows.append((line_no, data))
        return rows
    finally:
        workbook.close()


def _normalize_name_key(full_name: str) -> str:
    return " ".join(full_name.lower().split())


def _duplicate_identity(full_name: str, email: str | None) -> tuple[str, str | None]:
    return (_normalize_name_key(full_name), email.casefold() if email else None)


def _existing_clients_by_identity(db: Session) -> dict[tuple[str, str | None], Client]:
    clients = db.scalars(select(Client)).all()
    by_identity: dict[tuple[str, str | None], Client] = {}
    for client in clients:
        key = _duplicate_identity(client.full_name, client.email)
        if key not in by_identity:
            by_identity[key] = client
    return by_identity


def _row_to_client_payload(raw: dict[str, str]) -> ClientCreate:
    name = format_person_name(raw.get("full_name", "").strip())
    phone_raw = raw.get("phone", "").strip()
    digits = phone_digits(phone_raw)
    if len(digits) < 10:
        raise ValueError("Telefone inválido")
    phone = format_brazil_phone(phone_raw)
    email = normalize_email_field(raw.get("email", ""))
    birth = parse_birth_date(raw.get("birth_date", ""))
    notes_raw = raw.get("notes", "").strip()
    notes = notes_raw or None
    return ClientCreate(
        full_name=name,
        phone=phone,
        email=email,
        birth_date=birth,
        notes=notes,
    )


def import_clients_from_file(
    *,
    db: Session,
    content: bytes,
    filename: str,
    dry_run: bool,
) -> ClientImportResult:
    if len(content) > MAX_IMPORT_BYTES:
        raise ValueError("Arquivo muito grande. Limite de 5 MB.")

    parsed_rows = _parse_table_rows(content, filename)
    if len(parsed_rows) > MAX_IMPORT_ROWS:
        raise ValueError(f"Limite de {MAX_IMPORT_ROWS} linhas por importação.")

    existing_by_identity = _existing_clients_by_identity(db)
    seen_in_file: set[tuple[str, str | None]] = set()

    created = 0
    skipped = 0
    failed = 0
    issues: list[ClientImportIssue] = []
    preview: list[ClientImportRowPreview] = []

    pending_clients: list[Client] = []

    for row_number, raw in parsed_rows:
        try:
            payload = _row_to_client_payload(raw)
        except (ValueError, ValidationError) as exc:
            failed += 1
            msg = str(exc)
            if isinstance(exc, ValidationError):
                msg = "; ".join(err["msg"] for err in exc.errors())
            issues.append(ClientImportIssue(row=row_number, kind="error", message=msg))
            continue

        identity = _duplicate_identity(payload.full_name, payload.email)

        if identity in seen_in_file:
            skipped += 1
            issues.append(
                ClientImportIssue(
                    row=row_number,
                    kind="skipped",
                    message="Duplicado na planilha (mesmo nome e e-mail)",
                )
            )
            continue

        if identity in existing_by_identity:
            skipped += 1
            existing = existing_by_identity[identity]
            email_hint = f", {existing.email}" if existing.email else ""
            issues.append(
                ClientImportIssue(
                    row=row_number,
                    kind="skipped",
                    message=f"Cliente já cadastrado com mesmo nome e e-mail ({existing.full_name}{email_hint})",
                )
            )
            continue

        seen_in_file.add(identity)
        created += 1

        if len(preview) < PREVIEW_LIMIT:
            preview.append(
                ClientImportRowPreview(
                    row=row_number,
                    full_name=payload.full_name,
                    phone=payload.phone,
                    email=payload.email,
                    birth_date=payload.birth_date,
                )
            )

        if not dry_run:
            client = Client(**payload.model_dump())
            pending_clients.append(client)
            existing_by_identity[identity] = client

    if not dry_run and pending_clients:
        db.add_all(pending_clients)
        db.commit()

    return ClientImportResult(
        dry_run=dry_run,
        total_rows=len(parsed_rows),
        created=created if not dry_run else 0,
        ready_to_create=created,
        skipped=skipped,
        failed=failed,
        issues=issues,
        preview=preview,
    )


def clients_export_csv(clients: list[Client]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
    writer.writerow(["nome", "telefone", "email", "data_nascimento", "observacoes"])
    for client in sorted(clients, key=lambda c: c.full_name.lower()):
        birth = client.birth_date.strftime("%d/%m/%Y") if client.birth_date else ""
        writer.writerow(
            [
                client.full_name,
                client.phone,
                client.email or "",
                birth,
                client.notes or "",
            ]
        )
    return buffer.getvalue()