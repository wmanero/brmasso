import { describe, expect, it } from 'vitest'
import { buildWhatsAppSendUrl, canSendAppointmentWhatsApp, whatsappPhoneDigits } from './whatsapp'
import type { Appointment } from '../types'

const baseAppointment: Appointment = {
  id: 1,
  client_id: 1,
  therapist_id: 2,
  service_name: 'Massagem',
  starts_at: '2030-01-15T10:00:00',
  duration_minutes: 60,
  status: 'scheduled',
  notes: null,
  client_name: 'Ana',
  client_phone: '(11) 91234-5678',
}

describe('whatsapp', () => {
  it('normaliza telefone para wa.me', () => {
    expect(whatsappPhoneDigits('11912345678')).toBe('5511912345678')
    expect(whatsappPhoneDigits('123')).toBeNull()
  })

  it('monta URL de envio', () => {
    const url = buildWhatsAppSendUrl('11912345678', 'Olá')
    expect(url).toContain('https://wa.me/5511912345678')
    expect(url).toContain(encodeURIComponent('Olá'))
  })

  it('canSendAppointmentWhatsApp exige mesmo terapeuta e telefone', () => {
    expect(canSendAppointmentWhatsApp(baseAppointment, 2)).toBe(true)
    expect(canSendAppointmentWhatsApp(baseAppointment, 3)).toBe(false)
    expect(
      canSendAppointmentWhatsApp(baseAppointment, 3, { allowAllTherapists: true }),
    ).toBe(true)
    expect(
      canSendAppointmentWhatsApp({ ...baseAppointment, status: 'completed' }, 2),
    ).toBe(false)
    expect(
      canSendAppointmentWhatsApp(
        { ...baseAppointment, status: 'cancelled' },
        2,
        { templateKind: 'cancellation' },
      ),
    ).toBe(true)
  })
})