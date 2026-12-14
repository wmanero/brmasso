import type { Appointment, User } from '../types'

export type UserRole = User['role']

export function isClinicalProfessional(user: User | null | undefined): boolean {
  return user?.role === 'therapist'
}

export function isStaffAdmin(user: User | null | undefined): boolean {
  return user?.role === 'ti' || user?.role === 'admin'
}

/** Pode ver e agir em agendamentos de qualquer profissional (testes / suporte). */
export function canAccessAllAppointments(user: User | null | undefined): boolean {
  return isStaffAdmin(user)
}

/** Excluir agendamento: qualquer terapeuta ou TI/admin. */
export function canDeleteAppointment(
  user: User | null | undefined,
  _appointment: Pick<Appointment, 'therapist_id'>,
): boolean {
  if (!user) return false
  if (canAccessAllAppointments(user)) return true
  return isClinicalProfessional(user)
}