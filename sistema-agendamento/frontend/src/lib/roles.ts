import type { User } from '../types'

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