# Deploy na VM compartilhada (163.176.58.89)

Cenário atual na VM (sem derrubar os outros serviços):

| Serviço | Hostname | Como entra |
|---------|----------|------------|
| Landing + API legada | `espacobarbararodrigues.com.br` | `brmasso-nginx-1` :80/:443 |
| Controle remédio | `controle-remedio.duckdns.org` | mesmo nginx → `controle-remedio-app:8090` |
| Postgres legado | host `:5432` | `brmasso-postgres-1` |
| **Agendamento interno** | ex. `agenda-ebr.duckdns.org` | nginx → `br-agendamento-frontend` / API |

O agendamento segue o **mesmo padrão do controle-remédio**: stack própria, **sem** nginx na stack, rede Docker `brmasso_default`.

---

## Pré-requisitos

1. DNS: subdomínio `APP_DOMAIN` (no `.env`) → registro **A** para `163.176.58.89`.
2. Repositório em `~/brmasso` com `git` apontando para o remoto (branch `main`).
3. Arquivo **`~/brmasso/sistema-agendamento/.env`** de produção (nunca commitar):
   - `SECRET_KEY`, `APP_DOMAIN`
   - `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` (senha **sem** `@` — quebra URL se não escapar)
   - `THERAPIST_*` só importam na **primeira** subida com tabela `users` vazia; depois use Conta no app.

---

## Acesso SSH

Como conectar na VM (chave local, troubleshooting): **[ACESSO_VM_SSH.md](./ACESSO_VM_SSH.md)**.  
A chave privada em `acesso vm/` **não** vai para o Git (pasta no `.gitignore`); os arquivos `.md` de infra **podem** ser commitados.

---

## Comando padrão de deploy (rotina)

Sempre a partir do clone Git na VM — **não** substituir o código só com `scp`/tarball sem depois alinhar o `git` ao `main`.

```bash
cd ~/brmasso
git pull origin main

cd sistema-agendamento
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml up -d --build
```

### Por que `--env-file .env` é obrigatório

O Compose interpola `POSTGRES_PASSWORD` e `DATABASE_URL` no `docker-compose.shared-vm.yml`. Sem `--env-file .env`, as variáveis podem ficar vazias no momento do `up` (avisos `POSTGRES_PASSWORD is not set`). O backend sobe com senha errada na URL enquanto o Postgres no volume mantém a senha antiga → loop com `password authentication failed for user "brmasso"`.

### Deploy só de app (recomendado no dia a dia)

Para publicar mudanças de **backend/frontend** sem mexer no container do Postgres:

```bash
cd ~/brmasso/sistema-agendamento
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml up -d --build backend frontend
```

O serviço `postgres` não é reconstruído nem recriado sem necessidade.

---

## O que **não** fazer (evita perda de dados e incidente de senha)

| Ação | Risco |
|------|--------|
| `docker compose ... down -v` | Apaga o volume `*_agendamento_postgres_data` — **perde clientes e agendamentos**. |
| Copiar `.env` de outra máquina por cima do de produção | `POSTGRES_PASSWORD` diferente do que está gravado no volume → backend não conecta. |
| `up --build` **sem** `--env-file .env` | Senha interpolada errada no backend; Postgres pode ser recriado com env inconsistente. |
| Deploy apenas por tarball sobrescrevendo arquivos | Código e `git` ficam dessincronizados; fácil commitar `.env` errado ou lixo `._*`. |

### Se você **precisou** trocar `POSTGRES_PASSWORD` no `.env`

O volume já inicializado **ignora** a variável do Compose — a senha no banco é a da criação original. Alinhe no Postgres (na VM, com a senha nova já no `.env`):

```bash
cd ~/brmasso/sistema-agendamento
DB=$(grep -m1 '^POSTGRES_DB=' .env | cut -d= -f2-)
PW=$(grep -m1 '^POSTGRES_PASSWORD=' .env | cut -d= -f2-)
docker exec br-agendamento-postgres psql -U brmasso -d "$DB" -c "ALTER USER brmasso WITH PASSWORD '$PW';"
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml up -d backend
```

---

## Primeira instalação (stack nova)

```bash
cd ~/brmasso
git pull origin main
cd sistema-agendamento
cp .env.example .env   # editar com valores de produção antes de subir
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml up -d --build
```

Nginx (`~/brmasso/infra/nginx/default.conf`): copiar blocos de `infra/nginx/snippet-agenda.shared-vm.conf`, ajustar domínio, **append** ao arquivo existente.

Certificado (HTTP já servindo o domínio na porta 80):

```bash
cd ~/brmasso
docker compose run --rm certbot certonly --webroot -w /var/www/certbot \
  -d SEU_DOMINIO_AGENDA --email SEU_EMAIL --agree-tos --no-eff-email
docker compose restart nginx
```

---

## Validar após o deploy

Na VM (substitua o domínio pelo `APP_DOMAIN` do `.env`):

```bash
curl -sf "https://SEU_DOMINIO_AGENDA/api/v1/health"
# esperado: {"status":"ok"}

docker ps --filter name=br-agendamento --format '{{.Names}} {{.Status}}'
docker logs br-agendamento-backend --tail 20
```

Se o health falhar e o log mostrar `password authentication failed`, veja a seção de alinhamento de senha acima — **não** apague o volume.

---

## Atualizações (resumo)

```bash
cd ~/brmasso && git pull origin main
cd sistema-agendamento
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml up -d --build backend frontend
```

Opcional: conferir que o código na VM bate com o remoto:

```bash
cd ~/brmasso && git fetch origin && git log -1 --oneline HEAD && git log -1 --oneline origin/main
```

Os dois commits devem ser iguais após um deploy limpo.

---

## Rollback de versão (sem apagar banco)

```bash
cd ~/brmasso
git fetch origin
git checkout main
git reset --hard ORIGEM_COMMIT_ANTERIOR   # use o hash do commit bom, não force push no GitHub sem necessidade

cd sistema-agendamento
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml up -d --build backend frontend
```

Para **derrubar só os containers** (mantendo o volume):

```bash
cd ~/brmasso/sistema-agendamento
docker compose --env-file .env -f infra/docker-compose.shared-vm.yml down
# não use -v
```

Remover blocos do domínio da agenda em `~/brmasso/infra/nginx/default.conf` e `docker compose restart nginx` — landing e controle-remédio seguem intactos.

---

## Backup automático do Postgres (agendamento)

Script: `scripts/backup-postgres.sh` — faz `pg_dump` no container `br-agendamento-postgres` **sem** derrubar o banco (cadastros seguem normais durante o dump).

**Retenção:** mantém só os **14 backups** `.sql.gz` mais recentes em `sistema-agendamento/backups/`; os mais antigos são apagados automaticamente.

Teste manual (na VM):

```bash
~/brmasso/sistema-agendamento/scripts/backup-postgres.sh
ls -lh ~/brmasso/sistema-agendamento/backups/
```

Cron diário às **02:00** (horário da VM, usuário `ubuntu`):

```bash
# br-agendamento postgres backup (retem 14 dumps em sistema-agendamento/backups/)
0 2 * * * /home/ubuntu/brmasso/sistema-agendamento/scripts/backup-postgres.sh >> /home/ubuntu/brmasso/sistema-agendamento/backups/cron.log 2>&1
```

Se `crontab` não existir: `sudo apt install -y cron && sudo systemctl enable --now cron`.

Log do agendamento: `backups/cron.log`. Restore (com cuidado, em janela de manutenção): ver `infra/DEPLOY_OCI.md` seção restore — mesmo formato `gunzip | psql`.

### Retenção da auditoria (`audit_logs`)

Script: `scripts/prune-audit-logs.sh` — apaga registros com **mais de 12 meses** (ajuste com `AUDIT_RETENTION_MONTHS`).

Teste manual (na VM):

```bash
~/brmasso/sistema-agendamento/scripts/prune-audit-logs.sh
```

Cron sugerido (semanal, domingo 02:15):

```bash
# br-agendamento auditoria (retém ~12 meses em audit_logs)
15 2 * * 0 /home/ubuntu/brmasso/sistema-agendamento/scripts/prune-audit-logs.sh >> /home/ubuntu/brmasso/sistema-agendamento/backups/cron.log 2>&1
```

---

## Checklist rápido

- [ ] `git pull` em `~/brmasso` (não só cópia manual de arquivos)
- [ ] `docker compose` sempre com `--env-file .env` e `-f infra/docker-compose.shared-vm.yml`
- [ ] Deploy rotina: `--build backend frontend` (Postgres intocado)
- [ ] Nunca `down -v` em produção
- [ ] `curl …/api/v1/health` OK e login no app testado após mudanças grandes
- [ ] Backup diário ativo (`crontab -l` com `backup-postgres.sh`)
- [ ] Retenção de auditoria (`crontab -l` com `prune-audit-logs.sh`, opcional)