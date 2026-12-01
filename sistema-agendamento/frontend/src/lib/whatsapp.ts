import { parseApiDateTime } from './datetime'
import { phoneDigits } from './formatters'
import type { Appointment } from '../types'

/** Numero no formato wa.me (55 + DDD + numero, so digitos). */
export function whatsappPhoneDigits(phone: string): string | null {
  let digits = phoneDigits(phone)
  if (digits.length < 10) return null
  if (digits.length <= 11) digits = `55${digits}`
  return digits
}

export function buildWhatsAppSendUrl(clientPhone: string, message: string): string | null {
  const digits = whatsappPhoneDigits(clientPhone)
  if (!digits) return null
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

function formatAppointmentDateTime(startsAt: string): { date: string; time: string } {
  const d = parseApiDateTime(startsAt)
  return {
    date: d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
    time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  }
}

export function buildAppointmentConfirmationMessage(
  appointment: Appointment,
  therapistWhatsappDisplay?: string | null,
): string {
  const clientName = appointment.client_name?.trim() || 'cliente'
  const firstName = clientName.split(/\s+/)[0] || clientName
  const therapistName = appointment.therapist_name?.trim() || 'nossa equipe'
  const { date, time } = formatAppointmentDateTime(appointment.starts_at)

  const lines = [
    `Ola, ${firstName}! Tudo bem?`,
    '',
    'Confirmamos seu agendamento na Barbará Rodrigues Massoterapia:',
    '',
    `Data: ${date}`,
    `Horario: ${time}`,
    `Servico: ${appointment.service_name}`,
    `Duracao: ${appointment.duration_minutes} min`,
    `Profissional: ${therapistName}`,
  ]

  if (therapistWhatsappDisplay?.trim()) {
    lines.push('', `Qualquer duvida, fale comigo no WhatsApp ${therapistWhatsappDisplay.trim()}.`)
  } else {
    lines.push('', 'Qualquer duvida, estou a disposicao.')
  }

  lines.push('', therapistName)
  return lines.join('\n')
}

export function canSendAppointmentWhatsApp(
  appointment: Appointment,
  loggedInUserId: number | undefined,
): boolean {
  if (!loggedInUserId || appointment.therapist_id !== loggedInUserId) return false
  if (appointment.status === 'cancelled' || appointment.status === 'completed') return false
  if (!appointment.client_phone?.trim()) return false
  return whatsappPhoneDigits(appointment.client_phone) !== null
}
