from __future__ import annotations

import json
import re
from typing import Any

from pydantic import BaseModel, Field

TEMPLATE_VARIABLES = [
    "primeiro_nome",
    "nome_cliente",
    "data",
    "horario",
    "servico",
    "duracao",
    "profissional",
    "whatsapp_profissional",
    "assinatura",
]

DEFAULT_WHATSAPP_TEMPLATES: dict[str, str] = {
    "confirmation": """Olá, {{primeiro_nome}}! Tudo bem?

Confirmamos seu agendamento no Espaço Bárbara Rodrigues:

Data: {{data}}
Horário: {{horario}}
Serviço: {{servico}}
Duração: {{duracao}} min
Profissional: {{profissional}}

{{rodape_contato}}

{{assinatura}}""",
    "reminder": """Olá, {{primeiro_nome}}! Passando para lembrar do seu atendimento:

{{data}} às {{horario}}
Serviço: {{servico}}
Profissional: {{profissional}}

Até breve!
{{assinatura}}""",
    "cancellation": """Olá, {{primeiro_nome}}.

Informamos que seu agendamento abaixo foi cancelado:

{{data}} às {{horario}}
Serviço: {{servico}}
Profissional: {{profissional}}

Qualquer dúvida, estou à disposição.
{{assinatura}}""",
}


class WhatsAppTemplates(BaseModel):
    confirmation: str = Field(min_length=10, max_length=4000)
    reminder: str = Field(min_length=10, max_length=4000)
    cancellation: str = Field(min_length=10, max_length=4000)


class WhatsAppTemplatesUpdate(BaseModel):
    confirmation: str = Field(min_length=10, max_length=4000)
    reminder: str = Field(min_length=10, max_length=4000)
    cancellation: str = Field(min_length=10, max_length=4000)


def default_whatsapp_templates() -> WhatsAppTemplates:
    return WhatsAppTemplates(**DEFAULT_WHATSAPP_TEMPLATES)


def resolve_whatsapp_templates(raw_json: str | None) -> WhatsAppTemplates:
    defaults = DEFAULT_WHATSAPP_TEMPLATES
    if not raw_json or not raw_json.strip():
        return default_whatsapp_templates()
    try:
        data = json.loads(raw_json)
    except json.JSONDecodeError:
        return default_whatsapp_templates()
    if not isinstance(data, dict):
        return default_whatsapp_templates()
    merged = {
        "confirmation": str(data.get("confirmation", defaults["confirmation"])),
        "reminder": str(data.get("reminder", defaults["reminder"])),
        "cancellation": str(data.get("cancellation", defaults["cancellation"])),
    }
    return WhatsAppTemplates(**merged)


def dump_whatsapp_templates(templates: WhatsAppTemplates) -> str:
    return json.dumps(templates.model_dump(), ensure_ascii=False)


_VAR_PATTERN = re.compile(r"\{\{(\w+)\}\}")


def render_whatsapp_template(template: str, variables: dict[str, Any]) -> str:
    def replacer(match: re.Match[str]) -> str:
        key = match.group(1)
        value = variables.get(key, "")
        return str(value) if value is not None else ""

    return _VAR_PATTERN.sub(replacer, template)