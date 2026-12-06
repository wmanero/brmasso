import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppointmentAnamnesisBadges } from '../components/AppointmentAnamnesisBadges'
import { WhatsAppConfirmButton } from '../components/WhatsAppConfirmButton'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { statusBadgeClass, statusLabel } from '../lib/appointmentStatus'
import { addDays, formatDayLabel, formatTime, parseApiDateTime, toApiRangeBoundary } from '../lib/datetime'
import { canSendAppointmentWhatsApp } from '../lib/whatsapp'
import { canAccessAllAppointments } from '../lib/roles'
import type { Appointment, WhatsAppTemplates } from '../types'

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

const REMINDER_STATUSES = new Set<Appointment['status']>(['scheduled', 'confirmed'])

function ReminderRow({
  appointment,
  userId,
  userWhatsapp,
  userName,
  templates,
  staffView,
}: {
  appointment: Appointment
  userId: number
  userWhatsapp?: string | null
  userName?: string | null
  templates?: WhatsAppTemplates | null
  staffView?: boolean
}) {
  const canRemind = canSendAppointmentWhatsApp(appointment, userId, {
    templateKind: 'reminder',
    allowAllTherapists: staffView,
  })

  return (
    <li className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-zinc-900">{appointment.client_name ?? 'Cliente'}</p>
          <p className="mt-0.5 text-sm text-zinc-600">
            {formatTime(appointment.starts_at)} · {appointment.service_name} · {appointment.duration_minutes} min
          </p>
          {staffView && appointment.therapist_name ? (
            <p className="mt-0.5 text-xs text-zinc-500">{appointment.therapist_name}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(appointment.status)}`}
          >
            {statusLabel(appointment.status)}
          </span>
          <AppointmentAnamnesisBadges appointment={appointment} />
        </div>
      </div>
      {canRemind ? (
        <WhatsAppConfirmButton
          appointment={appointment}
          templateKind="reminder"
          loggedInUserId={userId}
          therapistWhatsappDisplay={userWhatsapp}
          therapistFullName={staffView ? appointment.therapist_name : userName}
          whatsappTemplates={staffView ? null : templates}
          allowAllTherapists={staffView}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
        />
      ) : (
        <p className="mt-3 text-sm text-zinc-500">
          {!appointment.client_phone?.trim()
            ? 'Cliente sem telefone cadastrado.'
            : 'Telefone inválido para WhatsApp.'}
        </p>
      )}
    </li>
  )
}

function DaySection({
  title,
  appointments,
  userId,
  userWhatsapp,
  userName,
  templates,
  staffView,
}: {
  title: string
  appointments: Appointment[]
  userId: number
  userWhatsapp?: string | null
  userName?: string | null
  templates?: WhatsAppTemplates | null
  staffView?: boolean
}) {
  if (appointments.length === 0) {
    return (
      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{title}</h3>
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-600">
          Nenhum atendimento agendado ou confirmado.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{title}</h3>
      <ul className="space-y-3">
        {appointments.map((appt) => (
          <ReminderRow
            key={appt.id}
            appointment={appt}
            userId={userId}
            userWhatsapp={userWhatsapp}
            userName={userName}
            templates={templates}
            staffView={staffView}
          />
        ))}
      </ul>
    </section>
  )
}

export function RemindersPage() {
  const { token, user } = useAuth()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const range = useMemo(() => {
    const from = startOfDay(new Date())
    const to = endOfDay(addDays(from, 1))
    return { from: toApiRangeBoundary(from), to: toApiRangeBoundary(to) }
  }, [])

  const reload = useCallback(() => {
    if (!token || !user) return
    setLoading(true)
    setError('')
    const params = canAccessAllAppointments(user)
      ? range
      : { ...range, therapist_id: user.id }
    api
      .appointments(token, params)
      .then((rows) => {
        const filtered = rows
          .filter((a) => REMINDER_STATUSES.has(a.status))
          .sort((a, b) => parseApiDateTime(a.starts_at).getTime() - parseApiDateTime(b.starts_at).getTime())
        setAppointments(filtered)
      })
      .catch(() => setError('Não foi possível carregar os agendamentos'))
      .finally(() => setLoading(false))
  }, [token, user, range])

  useEffect(() => {
    reload()
  }, [reload])

  const { today, tomorrow } = useMemo(() => {
    const now = new Date()
    const todayList: Appointment[] = []
    const tomorrowList: Appointment[] = []
    const tomorrowDate = addDays(startOfDay(now), 1)
    for (const appt of appointments) {
      const d = parseApiDateTime(appt.starts_at)
      if (isSameCalendarDay(d, now)) todayList.push(appt)
      else if (isSameCalendarDay(d, tomorrowDate)) tomorrowList.push(appt)
    }
    return { today: todayList, tomorrow: tomorrowList }
  }, [appointments])

  const todayLabel = formatDayLabel(new Date())
  const tomorrowLabel = formatDayLabel(addDays(new Date(), 1))

  return (
    <div className="mx-auto max-w-lg space-y-6 lg:max-w-2xl">
      <div>
        <Link to="/" className="text-sm font-medium text-violet-700 hover:text-violet-900 lg:hidden">
          ← Voltar para agenda
        </Link>
        <h2 className="mt-2 text-xl font-semibold lg:mt-0 lg:text-2xl">Lembretes no WhatsApp</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          Atendimentos <strong>agendados</strong> ou <strong>confirmados</strong> para hoje e amanhã
          {user && canAccessAllAppointments(user) ? ' — de todas as profissionais' : ' — apenas os seus'}.
          Toque em &quot;Enviar lembrete&quot; para abrir o WhatsApp com a mensagem personalizada.
        </p>
      </div>

      {loading ? <p className="text-sm text-zinc-600">Carregando…</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {!loading && !error && user ? (
        <div className="space-y-8">
          <DaySection
            title={`Hoje (${todayLabel})`}
            appointments={today}
            userId={user.id}
            userWhatsapp={user.whatsapp_phone}
            userName={user.full_name}
            templates={user.whatsapp_templates}
            staffView={canAccessAllAppointments(user)}
          />
          <DaySection
            title={`Amanhã (${tomorrowLabel})`}
            appointments={tomorrow}
            userId={user.id}
            userWhatsapp={user.whatsapp_phone}
            userName={user.full_name}
            templates={user.whatsapp_templates}
            staffView={canAccessAllAppointments(user)}
          />
        </div>
      ) : null}
    </div>
  )
}