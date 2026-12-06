import { parseApiDateTime } from './datetime'
import type { Appointment, WhatsAppTemplateKind, WhatsAppTemplates } from '../types'

export const WHATSAPP_TEMPLATE_VARIABLES: { key: string; label: string }[] = [
  { key: 'primeiro_nome', label: 'Primeiro nome do cliente' },
  { key: 'nome_cliente', label: 'Nome completo do cliente' },
  { key: 'data', label: 'Data por extenso' },
  { key: 'horario', label: 'Horario' },
  { key: 'servico', label: 'Servico' },
  { key: 'duracao', label: 'Duracao em minutos' },
  { key: 'profissional', label: 'Nome da profissional' },
  { key: 'whatsapp_profissional', label: 'WhatsApp da profissional' },
  { key: 'rodape_contato', label: 'Frase de contato (confirmacao)' },
  { key: 'assinatura', label: 'Assinatura (nome da profissional)' },
]

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplates = {
  confirmation: `Ola, {{primeiro_nome}}! Tudo bem?

Confirmamos seu agendamento no Espaço Bárbara Rodrigues:

Data: {{data}}
Horario: {{horario}}
Servico: {{servico}}
Duracao: {{duracao}} min
Profissional: {{profissional}}

{{rodape_contato}}

{{assinatura}}`,
  reminder: `Ola, {{primeiro_nome}}! Passando para lembrar do seu atendimento:

{{data}} as {{horario}}
Servico: {{servico}}
Profissional: {{profissional}}

Ate breve!
{{assinatura}}`,
  cancellation: `Ola, {{primeiro_nome}}.

Informamos que seu agendamento abaixo foi cancelado:

{{data}} as {{horario}}
Servico: {{servico}}
Profissional: {{profissional}}

Qualquer duvida, estou a disposicao.
{{assinatura}}`,
}

export function mergeWhatsAppTemplates(templates: WhatsAppTemplates | null | undefined): WhatsAppTemplates {
  if (!templates) return DEFAULT_WHATSAPP_TEMPLATES
  return {
    confirmation: templates.confirmation?.trim() || DEFAULT_WHATSAPP_TEMPLATES.confirmation,
    reminder: templates.reminder?.trim() || DEFAULT_WHATSAPP_TEMPLATES.reminder,
    cancellation: templates.cancellation?.trim() || DEFAULT_WHATSAPP_TEMPLATES.cancellation,
  }
}

function formatAppointmentDateTime(startsAt: string): { date: string; time: string } {
  const d = parseApiDateTime(startsAt)
  return {
    date: d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
    time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  }
}

export function buildTemplateVariables(
  appointment: Appointment,
  therapistWhatsappDisplay?: string | null,
  therapistFullName?: string | null,
): Record<string, string> {
  const clientName = appointment.client_name?.trim() || 'cliente'
  const firstName = clientName.split(/\s+/)[0] || clientName
  const therapistName = therapistFullName?.trim() || appointment.therapist_name?.trim() || 'nossa equipe'
  const { date, time } = formatAppointmentDateTime(appointment.starts_at)
  const wa = therapistWhatsappDisplay?.trim() || ''
  const rodape = wa
    ? `Qualquer duvida, fale comigo no WhatsApp ${wa}.`
    : 'Qualquer duvida, estou a disposicao.'

  return {
    primeiro_nome: firstName,
    nome_cliente: clientName,
    data: date,
    horario: time,
    servico: appointment.service_name,
    duracao: String(appointment.duration_minutes),
    profissional: therapistName,
    whatsapp_profissional: wa,
    rodape_contato: rodape,
    assinatura: therapistName,
  }
}

export function renderWhatsAppTemplate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? '')
}

export function buildAppointmentWhatsAppMessage(
  kind: WhatsAppTemplateKind,
  appointment: Appointment,
  templates: WhatsAppTemplates | null | undefined,
  therapistWhatsappDisplay?: string | null,
  therapistFullName?: string | null,
): string {
  const merged = mergeWhatsAppTemplates(templates)
  const body = merged[kind]
  const vars = buildTemplateVariables(appointment, therapistWhatsappDisplay, therapistFullName)
  return renderWhatsAppTemplate(body, vars)
}

export const WHATSAPP_TEMPLATE_LABELS: Record<WhatsAppTemplateKind, string> = {
  confirmation: 'Confirmacao de agendamento',
  reminder: 'Lembrete',
  cancellation: 'Cancelamento',
}