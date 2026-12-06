# Deploy na VM compartilhada (163.176.58.89)

Cenario atual na VM (sem derrubar nada):

| Servico | Hostname | Como entra |
|---------|----------|------------|
| Landing + API legada | `espacobarbararodrigues.com.br` | `brmasso-nginx-1` :80/:443 |
| Controle remedio | `controle-remedio.duckdns.org` | mesmo nginx → `controle-remedio-app:8090` |
| Postgres legado | host `:5432` | `brmasso-postgres-1` |

O agendamento segue o **mesmo padrao do controle-remedio**: stack propria, **sem** nginx na stack, rede Docker `brmasso_default`.

## Pre-requisitos

1. DNS: subdominio `AGENDA_DOMINIO` → A para `163.176.58.89` (corrigir IP no `leiame`: **163**, nao 63).
2. `git pull` em `~/brmasso` com pasta `sistema-agendamento/` (branch com o app).
3. `sistema-agendamento/.env` de producao (`SECRET_KEY`, `POSTGRES_PASSWORD` sem `@`, `APP_DOMAIN`, terapeutas).

## Passos

```bash
cd ~/brmasso/sistema-agendamento
cp .env.example .env   # editar
docker compose -f infra/docker-compose.shared-vm.yml up -d --build
```

Validar (na VM):

```bash
docker exec br-agendamento-backend wget -qO- http://127.0.0.1:8000/api/v1/health
```

Nginx (`~/brmasso/infra/nginx/default.conf`): copiar blocos de `infra/nginx/snippet-agenda.shared-vm.conf`, ajustar `AGENDA_DOMINIO`, **append** ao arquivo existente.

Certificado (HTTP ja servindo o dominio na porta 80):

```bash
cd ~/brmasso
docker compose run --rm certbot certonly --webroot -w /var/www/certbot \
  -d AGENDA_DOMINIO --email SEU_EMAIL --agree-tos --no-eff-email
```

```bash
docker compose restart nginx
```

## Rollback

```bash
cd ~/brmasso/sistema-agendamento
docker compose -f infra/docker-compose.shared-vm.yml down
# remover blocos do dominio no default.conf e restart nginx — site e controle-remedio intactos
```

## Atualizacoes

```bash
cd ~/brmasso && git pull
cd sistema-agendamento
docker compose -f infra/docker-compose.shared-vm.yml up -d --build
```