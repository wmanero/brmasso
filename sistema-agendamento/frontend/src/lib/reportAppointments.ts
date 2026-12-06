import type { AppointmentStatus } from '../types'

export type ReportAppointmentStatusFilter = 'all' | AppointmentStatus

const STATUS_VALUES = new Set<string>(['scheduled', 'confirmed', 'completed', 'cancelled'])

export function parseReportAppointmentStatusFilter(raw: string | null): ReportAppointmentStatusFilter {
  if (!raw || raw === 'all') return 'all'
  return STATUS_VALUES.has(raw) ? (raw as AppointmentStatus) : 'all'
}

export function reportMonthAppointmentsHref(
  year: number,
  month: number,
  therapistId: number,
  status: ReportAppointmentStatusFilter,
): string {
  const params = new URLSearchParams({
    year: String(year),
    month: String(month),
    therapist_id: String(therapistId),
  })
  if (status !== 'all') params.set('status', status)
  return `/relatorios/agendamentos?${params.toString()}`
}

export const REPORT_STATUS_FILTER_LABELS: Record<ReportAppointmentStatusFilter, string> = {
  all: 'todos os status',
  scheduled: 'agendados',
  confirmed: 'confirmados',
  completed: 'realizados',
  cancelled: 'cancelados',
}