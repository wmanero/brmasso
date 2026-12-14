import logging
import smtplib
from datetime import datetime
from email.message import EmailMessage
from typing import Literal

from app.core.config import Settings, get_settings
from app.support_attachments import SupportAttachment

logger = logging.getLogger(__name__)

SupportTicketCategory = Literal["bug", "improvement", "other"]

CATEGORY_LABELS: dict[SupportTicketCategory, str] = {
    "bug": "Bug / problema",
    "improvement": "Sugestão de melhoria",
    "other": "Outro",
}


class SupportMailError(Exception):
    pass


def smtp_is_configured(settings: Settings | None = None) -> bool:
    cfg = settings or get_settings()
    return bool(cfg.smtp_host and cfg.smtp_user and cfg.smtp_password)


def send_support_ticket_email(
    *,
    category: SupportTicketCategory,
    subject_line: str,
    message: str,
    reporter_name: str,
    reporter_email: str,
    reporter_role: str,
    page_url: str | None = None,
    attachments: list[SupportAttachment] | None = None,
    settings: Settings | None = None,
) -> None:
    cfg = settings or get_settings()
    if not smtp_is_configured(cfg):
        raise SupportMailError("Envio de e-mail não configurado no servidor")

    category_label = CATEGORY_LABELS[category]
    subject = f"[BR Agenda] {category_label}: {subject_line}"
    from_addr = (cfg.smtp_from or cfg.smtp_user or "").strip()
    to_addr = cfg.support_email_to.strip()

    body_lines = [
        f"Categoria: {category_label}",
        f"Assunto: {subject_line}",
        "",
        "Mensagem:",
        message.strip(),
        "",
        "—",
        f"Enviado por: {reporter_name}",
        f"E-mail: {reporter_email}",
        f"Perfil: {reporter_role}",
        f"Data/hora (UTC): {datetime.now().astimezone().isoformat(timespec='seconds')}",
    ]
    if page_url:
        body_lines.append(f"Tela: {page_url.strip()}")
    if attachments:
        names = ", ".join(a.filename for a in attachments)
        body_lines.append(f"Anexos ({len(attachments)}): {names}")

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_addr
    msg["To"] = to_addr
    msg["Reply-To"] = reporter_email
    msg.set_content("\n".join(body_lines), charset="utf-8")

    for item in attachments or []:
        msg.add_attachment(
            item.data,
            maintype=item.maintype,
            subtype=item.subtype,
            filename=item.filename,
        )

    try:
        use_ssl = cfg.smtp_use_ssl or cfg.smtp_port == 465
        if use_ssl:
            with smtplib.SMTP_SSL(cfg.smtp_host, cfg.smtp_port, timeout=30) as smtp:
                smtp.login(cfg.smtp_user, cfg.smtp_password)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=30) as smtp:
                if cfg.smtp_use_tls:
                    smtp.starttls()
                smtp.login(cfg.smtp_user, cfg.smtp_password)
                smtp.send_message(msg)
    except OSError as err:
        logger.exception("Falha SMTP ao enviar ticket de suporte")
        raise SupportMailError("Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.") from err
    except smtplib.SMTPException as err:
        logger.exception("Erro SMTP ao enviar ticket de suporte")
        raise SupportMailError("Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.") from err