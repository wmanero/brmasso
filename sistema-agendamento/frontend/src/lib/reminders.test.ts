import { describe, expect, it } from 'vitest'
import { countReminderAppointments, isReminderAppointment } from './reminders'
import type { Appointment } from '../types'

function appt(partial: Partial<Appointment> & Pick<Appointment, 'starts_at' | 'status'>): Appointment {
  return {
    id: 1,
    client_id: 1,
    therapist_id: 1,
    service_name: 'Massagem',
    duration_minutes: 60,
    notes: null,
    ...partial,
  }
}

describe('reminders', () => {
  const ref = new Date(2026, 5, 15, 12, 0, 0)

  it('conta agendados/confirmados hoje e amanhã', () => {
    const rows = [
      appt({ id: 1, status: 'scheduled', starts_at: '2026-06-15T10:00:00' }),
      appt({ id: 2, status: 'confirmed', starts_at: '2026-06-16T18:00:00' }),
      appt({ id: 3, status: 'cancelled', starts_at: '2026-06-15T11:00:00' }),
      appt({ id: 4, status: 'scheduled', starts_at: '2026-06-17T10:00:00' }),
    ]
    expect(countReminderAppointments(rows, ref)).toBe(2)
  })

  it('isReminderAppointment reflete a mesma regra', () => {
    expect(isReminderAppointment(appt({ status: 'scheduled', starts_at: '2026-06-15T09:00:00' }), ref)).toBe(
      true,
    )
    expect(isReminderAppointment(appt({ status: 'completed', starts_at: '2026-06-15T09:00:00' }), ref)).toBe(
      false,
    )
  })
})