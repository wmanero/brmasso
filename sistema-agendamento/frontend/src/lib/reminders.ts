import { addDays, parseApiDateTime, toApiRangeBoundary } from './datetime'
import type { Appointment, User } from '../types'
import { canAccessAllAppointments } from './roles'

export const REMINDER_STATUSES = new Set<Appointment['status']>(['scheduled', 'confirmed'])

function startOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function endOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(23, 59, 59, 999)
  return copy
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString()
}

/** Intervalo hoje 00:00 até amanhã 23:59 (mesma janela da página de lembretes). */
export function remindersApiRange(reference = new Date()): { from: string; to: string } {
  const from = startOfDay(reference)
  const to = endOfDay(addDays(from, 1))
  return { from: toApiRangeBoundary(from), to: toApiRangeBoundary(to) }
}

export function isReminderAppointment(appointment: Appointment, reference = new Date()): boolean {
  if (!REMINDER_STATUSES.has(appointment.status)) return false
  const d = parseApiDateTime(appointment.starts_at)
  const today = startOfDay(reference)
  const tomorrow = addDays(today, 1)
  return isSameCalendarDay(d, today) || isSameCalendarDay(d, tomorrow)
}

export function countReminderAppointments(appointments: Appointment[], reference = new Date()): number {
  return appointments.filter((a) => isReminderAppointment(a, reference)).length
}

export function remindersListParams(user: User): { from: string; to: string; therapist_id?: number } {
  const range = remindersApiRange()
  if (canAccessAllAppointments(user)) return range
  return { ...range, therapist_id: user.id }
}

export function filterAndSortReminders(appointments: Appointment[]): Appointment[] {
  return appointments
    .filter((a) => REMINDER_STATUSES.has(a.status))
    .sort((a, b) => parseApiDateTime(a.starts_at).getTime() - parseApiDateTime(b.starts_at).getTime())
}