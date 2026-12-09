#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "== Backend (pytest) =="
cd "$ROOT/backend"
if [[ ! -d .venv ]]; then
  echo "Crie o venv antes: cd backend && python3.12 -m venv .venv && source .venv/bin/activate && pip install -e '.[dev]'"
  exit 1
fi
# shellcheck source=/dev/null
source .venv/bin/activate
pip install -q -e ".[dev]"
pytest -q

echo "== Frontend (vitest) =="
cd "$ROOT/frontend"
npm install --silent
npm run test

echo "OK — todos os testes passaram."