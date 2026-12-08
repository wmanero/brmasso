import { phoneDigits } from './formatters'
import { buildAppointmentWhatsAppMessage } from './whatsappTemplates'
import type { Appointment, WhatsAppTemplateKind, WhatsAppTemplates } from '../types'

export { buildAppointmentWhatsAppMessage, mergeWhatsAppTemplates } from './whatsappTemplates'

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

function sameTherapist(appointmentTherapistId: number, loggedInUserId: number): boolean {
  return Number(appointmentTherapistId) === Number(loggedInUserId)
}

export function canSendAppointmentWhatsApp(
  appointment: Appointment,
  loggedInUserId: number | undefined,
  options?: { allowAllTherapists?: boolean; templateKind?: WhatsAppTemplateKind },
): boolean {
  if (loggedInUserId == null) return false
  if (!options?.allowAllTherapists && !sameTherapist(appointment.therapist_id, loggedInUserId)) return false
  const kind = options?.templateKind ?? 'confirmation'
  if (kind === 'cancellation') {
    if (appointment.status !== 'cancelled') return false
  } else if (appointment.status === 'cancelled' || appointment.status === 'completed') {
    return false
  }
  if (!appointment.client_phone?.trim()) return false
  return whatsappPhoneDigits(appointment.client_phone) !== null
}

export function appointmentWhatsAppUrl(
  kind: WhatsAppTemplateKind,
  appointment: Appointment,
  templates: WhatsAppTemplates | null | undefined,
  therapistWhatsappDisplay?: string | null,
  therapistFullName?: string | null,
): string | null {
  if (!appointment.client_phone) return null
  const message = buildAppointmentWhatsAppMessage(
    kind,
    appointment,
    templates,
    therapistWhatsappDisplay,
    therapistFullName,
  )
  return buildWhatsAppSendUrl(appointment.client_phone, message)
}