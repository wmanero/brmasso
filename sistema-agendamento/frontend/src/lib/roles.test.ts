import { describe, expect, it } from 'vitest'
import { canDeleteAppointment, canAccessAllAppointments, isStaffAdmin } from './roles'
import type { Appointment, User } from '../types'

function user(partial: Partial<User> & Pick<User, 'id' | 'role'>): User {
  return {
    full_name: 'Test',
    email: 't@test.com',
    calendar_color: '#000000',
    whatsapp_phone: null,
    ...partial,
  }
}

const appt = (therapistId: number): Pick<Appointment, 'therapist_id'> => ({ therapist_id: therapistId })

describe('roles', () => {
  it('identifica staff admin', () => {
    expect(isStaffAdmin(user({ id: 1, role: 'ti' }))).toBe(true)
    expect(isStaffAdmin(user({ id: 2, role: 'therapist' }))).toBe(false)
  })

  it('canAccessAllAppointments só para TI/admin', () => {
    expect(canAccessAllAppointments(user({ id: 1, role: 'admin' }))).toBe(true)
    expect(canAccessAllAppointments(user({ id: 2, role: 'therapist' }))).toBe(false)
  })

  it('canDeleteAppointment respeita dono do agendamento', () => {
    const therapist = user({ id: 5, role: 'therapist' })
    expect(canDeleteAppointment(therapist, appt(5))).toBe(true)
    expect(canDeleteAppointment(therapist, appt(6))).toBe(false)
    expect(canDeleteAppointment(user({ id: 9, role: 'ti' }), appt(6))).toBe(true)
  })
})