import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AppointmentDetailSheet } from '../components/AppointmentDetailSheet'
import { AppointmentBillingBadge } from '../components/PaymentField'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import { statusBadgeClass, statusLabel } from '../lib/appointmentStatus'
import { formatDayLabel, formatTime, monthApiRange, parseApiDateTime } from '../lib/datetime'
import { parseReportAppointmentStatusFilter, REPORT_STATUS_FILTER_LABELS } from '../lib/reportAppointments'
import type { Appointment } from '../types'

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function parseQueryInt(raw: string | null): number | null {
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null
}

export function ReportMonthAppointmentsPage() {
  const { token } = useAuth()
  const [searchParams] = useSearchParams()
  const year = parseQueryInt(searchParams.get('year'))
  const month = parseQueryInt(searchParams.get('month'))
  const therapistId = parseQueryInt(searchParams.get('therapist_id'))
  const statusFilter = parseReportAppointmentStatusFilter(searchParams.get('status'))

  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [therapistName, setTherapistName] = useState('Profissional')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [selected, setSelected] = useState<Appointment | null>(null)

  const queryValid =
    year != null && month != null && month >= 1 && month <= 12 && therapistId != null

  useEffect(() => {
    if (!token || !queryValid || year == null || month == null || therapistId == null) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    const { from, to } = monthApiRange(year, month)
    Promise.all([api.appointments(token, { from, to, therapist_id: therapistId }), api.therapists(token)])
      .then(([rows, therapists]) => {
        if (cancelled) return
        const filtered =
          statusFilter === 'all' ? rows : rows.filter((a) => a.status === statusFilter)
        setAppointments(filtered)
        const fromRows = rows[0]?.therapist_name?.trim()
        const fromRoster = therapists.find((t) => t.id === therapistId)?.full_name
        setTherapistName(fromRows || fromRoster || 'Profissional')
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar os agendamentos')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token, queryValid, year, month, therapistId, statusFilter])

  const monthLabel =
    year != null && month != null ? `${MONTH_NAMES[month - 1] ?? month} de ${year}` : ''

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const appt of appointments) {
      const key = parseApiDateTime(appt.starts_at).toDateString()
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(appt)
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [appointments])

  function handleUpdated(appt: Appointment) {
    if (statusFilter !== 'all' && appt.status !== statusFilter) {
      setAppointments((list) => list.filter((item) => item.id !== appt.id))
      setSelected(null)
      return
    }
    setAppointments((list) => list.map((item) => (item.id === appt.id ? appt : item)))
    setSelected(appt)
  }

  function handleDeleted(appointmentId: number) {
    setAppointments((list) => list.filter((item) => item.id !== appointmentId))
    setSelected(null)
  }

  if (!queryValid) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">Link inválido. Volte ao resumo do mês e tente de novo.</p>
        <p className="hidden text-sm text-zinc-600 lg:block">
          <Link to="/relatorios" className="font-medium text-violet-700 hover:text-violet-900">
            ← Voltar aos relatórios
          </Link>
        </p>
      </div>
    )
  }

  const statusPhrase = REPORT_STATUS_FILTER_LABELS[statusFilter]

  async function handleExport() {
    if (!token || exporting || year == null || month == null || therapistId == null) return
    setExporting(true)
    setError('')
    try {
      await api.downloadAppointmentsExport(token, {
        year,
        month,
        therapist_id: therapistId,
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível exportar agendamentos')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5 lg:max-w-3xl">
      {selected ? (
        <AppointmentDetailSheet
          appointment={selected}
          onClose={() => setSelected(null)}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      ) : null}

      <div className="hidden lg:block">
        <Link to="/relatorios" className="text-sm font-medium text-violet-700 hover:text-violet-900">
          ← Voltar aos relatórios
        </Link>
      </div>

      <ListHeader
        therapistName={therapistName}
        monthLabel={monthLabel}
        statusPhrase={statusPhrase}
        count={appointments.length}
        exporting={exporting}
        onExport={handleExport}
      />

      {loading ? <p className="text-sm text-zinc-500">Carregando…</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {!loading && !error && appointments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center text-sm text-zinc-600">
          Nenhum agendamento neste filtro.
        </p>
      ) : null}

      {!loading && appointments.length > 0 ? (
        <div className="space-y-6">
          {byDay.map(([dayKey, items]) => {
            const day = parseApiDateTime(items[0]!.starts_at)
            return (
              <section key={dayKey} className="space-y-2">
                <h3 className="text-sm font-semibold capitalize text-zinc-700">{formatDayLabel(day)}</h3>
                <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
                  {items.map((appt) => (
                    <li key={appt.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(appt)}
                        className="flex w-full flex-wrap items-start justify-between gap-2 px-4 py-3 text-left hover:bg-zinc-50"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900">{appt.client_name}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-600">
                            <span>
                              {formatTime(appt.starts_at)} · {appt.service_name} · {appt.duration_minutes} min
                            </span>
                            <AppointmentBillingBadge appointment={appt} />
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(appt.status)}`}
                        >
                          {statusLabel(appt.status)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function ListHeader({
  therapistName,
  monthLabel,
  statusPhrase,
  count,
  exporting,
  onExport,
}: {
  therapistName: string
  monthLabel: string
  statusPhrase: string
  count: number
  exporting: boolean
  onExport: () => void
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-xl font-semibold text-zinc-900 lg:text-2xl">{therapistName}</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          {statusPhrase.charAt(0).toUpperCase() + statusPhrase.slice(1)} em {monthLabel}
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          {count} {count === 1 ? 'agendamento' : 'agendamentos'} · Toque para abrir detalhes
        </p>
      </div>
      <button
        type="button"
        onClick={onExport}
        disabled={exporting}
        className="shrink-0 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
      >
        {exporting ? 'Exportando…' : 'Exportar lista (CSV)'}
      </button>
    </div>
  )
}