import { parseApiDateTime } from './datetime'
import type { Appointment, WhatsAppTemplateKind, WhatsAppTemplates } from '../types'

export const WHATSAPP_TEMPLATE_VARIABLES: { key: string; label: string }[] = [
  { key: 'primeiro_nome', label: 'Primeiro nome do cliente' },
  { key: 'nome_cliente', label: 'Nome completo do cliente' },
  { key: 'data', label: 'Data por extenso' },
  { key: 'horario', label: 'Horário' },
  { key: 'servico', label: 'Serviço' },
  { key: 'duracao', label: 'Duração em minutos' },
  { key: 'profissional', label: 'Nome da profissional' },
  { key: 'whatsapp_profissional', label: 'WhatsApp da profissional' },
  { key: 'rodape_contato', label: 'Frase de contato (confirmação)' },
  { key: 'assinatura', label: 'Assinatura (nome da profissional)' },
]

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplates = {
  confirmation: `Olá, {{primeiro_nome}}! Tudo bem?

Confirmamos seu agendamento no Espaço Bárbara Rodrigues:

Data: {{data}}
Horário: {{horario}}
Serviço: {{servico}}
Duração: {{duracao}} min
Profissional: {{profissional}}

{{rodape_contato}}

{{assinatura}}`,
  reminder: `Olá, {{primeiro_nome}}! Passando para lembrar do seu atendimento:

{{data}} às {{horario}}
Serviço: {{servico}}
Profissional: {{profissional}}

Até breve!
{{assinatura}}`,
  cancellation: `Olá, {{primeiro_nome}}.

Informamos que seu agendamento abaixo foi cancelado:

{{data}} às {{horario}}
Serviço: {{servico}}
Profissional: {{profissional}}

Qualquer dúvida, estou à disposição.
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
    ? `Qualquer dúvida, fale comigo no WhatsApp ${wa}.`
    : 'Qualquer dúvida, estou à disposição.'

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
  confirmation: 'Confirmação de agendamento',
  reminder: 'Lembrete',
  cancellation: 'Cancelamento',
}