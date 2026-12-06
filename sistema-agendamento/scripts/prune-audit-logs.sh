#!/usr/bin/env bash
# Remove registros de auditoria mais antigos que a retenção configurada (padrão: 12 meses).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONTAINER="${POSTGRES_CONTAINER:-br-agendamento-postgres}"
DB_USER="${POSTGRES_USER:-brmasso}"
DB_NAME="${POSTGRES_DB:-br_agendamento}"
RETENTION_MONTHS="${AUDIT_RETENTION_MONTHS:-12}"

if ! [[ "$RETENTION_MONTHS" =~ ^[0-9]+$ ]] || [ "$RETENTION_MONTHS" -lt 1 ]; then
  echo "AUDIT_RETENTION_MONTHS deve ser um inteiro >= 1" >&2
  exit 1
fi

if [ -f "$ROOT/.env" ]; then
  DB_NAME="$(grep -m1 '^POSTGRES_DB=' "$ROOT/.env" | cut -d= -f2- | tr -d '\r')"
  DB_USER="$(grep -m1 '^POSTGRES_USER=' "$ROOT/.env" | cut -d= -f2- | tr -d '\r')"
fi

SQL="DELETE FROM audit_logs WHERE created_at < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '${RETENTION_MONTHS} months';"
RESULT="$(docker exec "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -c "$SQL")"
echo "$(date -Iseconds) Retenção ${RETENTION_MONTHS} meses: ${RESULT}"