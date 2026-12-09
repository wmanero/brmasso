# Testes automatizados

## Visão geral

| Parte | Ferramenta | O quê cobre |
|--------|------------|-------------|
| **Backend** | [pytest](https://docs.pytest.org/) + `TestClient` (FastAPI) | Health, login, conflito de horário, exclusão com permissão, auditoria |
| **Frontend** | [Vitest](https://vitest.dev/) | Funções puras em `roles`, `whatsapp`, `datetime` |

Os testes do backend usam **SQLite em memória** (banco isolado, recriado a cada teste). Não alteram `agendamento.db` de desenvolvimento.

## Backend

Requisitos: Python **3.12+** e virtualenv na pasta `backend/`.

```bash
cd sistema-agendamento/backend
source .venv/bin/activate
pip install -U pip
pip install -e ".[dev]"
pytest
```

Opções úteis:

```bash
pytest -q                    # saída resumida
pytest tests/test_appointments.py -v
pytest -k conflict           # filtro por nome
```

## Frontend

```bash
cd sistema-agendamento/frontend
npm install
npm run test                 # uma execução
npm run test:watch           # modo watch durante desenvolvimento
```

## Tudo de uma vez

Com venv do backend já criado:

```bash
chmod +x sistema-agendamento/scripts/test-all.sh
./sistema-agendamento/scripts/test-all.sh
```

## Antes de deploy (manual rápido)

Além dos testes automatizados, o [guia de deploy](../infra/DEPLOY_VM_COMPARTILHADA.md) recomenda:

- `curl https://<seu-dominio>/api/v1/health` → `{"status":"ok"}`
- Login no app após mudanças grandes

## Adicionar testes

- **API:** novos arquivos em `backend/tests/`, fixture `client` em `conftest.py`.
- **Frontend:** arquivos `*.test.ts` ao lado do módulo em `frontend/src/` (padrão do Vitest no `vite.config.ts`).