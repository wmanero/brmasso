import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { AppointmentColorField } from '../components/AppointmentColorField'
import { CourtesyField } from '../components/CourtesyField'
import { PaymentField } from '../components/PaymentField'
import { ClientAnamnesisBookingAlerts } from '../components/ClientAnamnesisBookingAlerts'
import { ClientSearchField } from '../components/ClientSearchField'
import { AppointmentDateTimeFields } from '../components/AppointmentDateTimeFields'
import { ServiceSelect } from '../components/ServiceSelect'
import { datetimeLocalFieldToApi, todayDateInputValue } from '../lib/datetime'
import type { AppointmentStatus, Client, ClientAnamnesisHints, Service, User } from '../types'

export function NewAppointmentPage() {
  const { token } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedClientId = searchParams.get('client_id') ?? ''
  const [clients, setClients] = useState<Client[]>([])
  const [recentClients, setRecentClients] = useState<Client[]>([])
  const [therapists, setTherapists] = useState<User[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [repeatWeekly, setRepeatWeekly] = useState(false)
  const [weeklyOccurrences, setWeeklyOccurrences] = useState(4)
  const [clientHints, setClientHints] = useState<ClientAnamnesisHints | null>(null)
  const [clientHintsLoading, setClientHintsLoading] = useState(false)
  const [form, setForm] = useState({
    client_id: preselectedClientId,
    therapist_id: '',
    service_name: '',
    starts_at: '',
    duration_minutes: '',
    status: 'scheduled' as AppointmentStatus,
    notes: '',
    calendar_color: '#6366f1',
    is_courtesy: false,
    is_paid: false,
  })

  useEffect(() => {
    if (!token) return
    Promise.all([
      api.clients(token),
      api.recentClients(token),
      api.therapists(token),
      api.services(token),
    ]).then(([c, recent, t, s]) => {
      setClients(c)
      setRecentClients(recent)
      setTherapists(t)
      setServices(s)
      setForm((f) => {
        if (f.therapist_id || t.length === 0) return f
        return {
          ...f,
          therapist_id: String(t[0]!.id),
          calendar_color: t[0]!.calendar_color ?? f.calendar_color,
        }
      })
    })
  }, [token])

  useEffect(() => {
    if (!token || !form.client_id) {
      setClientHints(null)
      setClientHintsLoading(false)
      return
    }
    const clientId = Number(form.client_id)
    if (!Number.isFinite(clientId)) {
      setClientHints(null)
      return
    }
    let cancelled = false
    setClientHintsLoading(true)
    api
      .clientAnamnesisHints(token, clientId)
      .then((hints) => {
        if (!cancelled) setClientHints(hints)
      })
      .catch(() => {
        if (!cancelled) setClientHints(null)
      })
      .finally(() => {
        if (!cancelled) setClientHintsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token, form.client_id])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError('')
    setInfo('')
    if (!form.client_id) {
      setError('Selecione um cliente na lista')
      return
    }
    if (!form.service_name.trim()) {
      setError('Selecione ao menos um serviço')
      return
    }
    const payload = {
      client_id: Number(form.client_id),
      therapist_id: Number(form.therapist_id),
      service_name: form.service_name.trim(),
      starts_at: datetimeLocalFieldToApi(form.starts_at),
      duration_minutes: Number(form.duration_minutes),
      status: form.status,
      notes: form.notes.trim() || null,
      calendar_color: form.calendar_color,
      is_courtesy: form.is_courtesy,
      is_paid: form.is_courtesy ? false : form.is_paid,
    }
    try {
      if (repeatWeekly) {
        const result = await api.createAppointmentSeries(token, {
          ...payload,
          weekly_occurrences: weeklyOccurrences,
        })
        if (result.skipped.length > 0) {
          setInfo(
            `${result.created.length} agendamento(s) criado(s). ${result.skipped.length} semana(s) ignorada(s) por conflito de horário.`,
          )
          window.setTimeout(() => navigate('/'), 2200)
          return
        }
      } else {
        await api.createAppointment(token, payload)
      }
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao agendar')
    }
  }

  return (
    <div className="space-y-5 lg:space-y-6">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Novo agendamento</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">Conflito apenas na mesma profissional</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:max-w-4xl lg:gap-6 lg:p-8"
      >
        <ClientSearchField
          required
          clients={clients}
          recentClients={recentClients}
          value={form.client_id}
          onChange={(client_id) => setForm((f) => ({ ...f, client_id }))}
        />

        <label className="block text-sm">
          Profissional
          <select
            required
            value={form.therapist_id}
            onChange={(e) => {
              const therapistId = e.target.value
              const therapist = therapists.find((t) => String(t.id) === therapistId)
              setForm((f) => ({
                ...f,
                therapist_id: therapistId,
                calendar_color: therapist?.calendar_color ?? f.calendar_color,
              }))
            }}
            className="field-select mt-1"
          >
            <option value="">Selecione</option>
            {therapists.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
        </label>

        {form.client_id ? (
          <div className="sm:col-span-2">
            <ClientAnamnesisBookingAlerts
              clientId={Number(form.client_id)}
              hints={clientHints}
              loading={clientHintsLoading}
            />
          </div>
        ) : null}

        <AppointmentDateTimeFields
          value={form.starts_at}
          minDate={todayDateInputValue()}
          onChange={(starts_at) => setForm((f) => ({ ...f, starts_at }))}
        />

        <div className="block text-sm sm:col-span-2">
          <span className="flex flex-wrap items-center justify-between gap-2">
            Serviços
            <Link to="/servicos" className="text-xs font-medium text-violet-700 hover:text-violet-900">
              Gerenciar serviços
            </Link>
          </span>
          <ServiceSelect
            services={services}
            value={form.service_name}
            onChange={(title, duration) =>
              setForm((f) => ({
                ...f,
                service_name: title,
                ...(duration ? { duration_minutes: String(duration) } : {}),
              }))
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
          <label className="flex items-center gap-3 text-sm">
            Duração (min)
            <input
              type="number"
              min={1}
              required
              value={form.duration_minutes}
              onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))}
              className="w-16 rounded-xl border border-zinc-300 px-2 py-2 text-center text-base"
            />
          </label>

          <AppointmentColorField
            inline
            value={form.calendar_color}
            onChange={(calendar_color) => setForm((f) => ({ ...f, calendar_color }))}
          />

          <label className="flex items-center gap-2 text-sm" title="Mesmo dia e horário nas próximas semanas">
            <input
              type="checkbox"
              checked={repeatWeekly}
              onChange={(e) => setRepeatWeekly(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300"
            />
            <span className="font-medium text-zinc-900">Repetir semanalmente</span>
          </label>
          {repeatWeekly ? (
            <label className="flex items-center gap-2 text-sm">
              Sessões
              <input
                type="number"
                min={2}
                max={26}
                required
                value={weeklyOccurrences}
                onChange={(e) => setWeeklyOccurrences(Number(e.target.value))}
                title="Inclui a primeira"
                className="w-16 rounded-xl border border-zinc-300 px-2 py-2 text-center"
              />
            </label>
          ) : null}

          <CourtesyField
            compact
            checked={form.is_courtesy}
            onChange={(is_courtesy) =>
              setForm((f) => ({ ...f, is_courtesy, ...(is_courtesy ? { is_paid: false } : {}) }))
            }
          />
          <PaymentField
            checked={form.is_paid}
            disabled={form.is_courtesy}
            onChange={(is_paid) => setForm((f) => ({ ...f, is_paid }))}
          />
        </div>
        <p className="text-xs text-zinc-500 sm:col-span-2">
          A maior duração dos serviços marcados entra como sugestão. Você pode alterar.
        </p>

        <label className="block text-sm sm:col-span-2">
          Observações
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2 lg:px-4"
          />
        </label>

        {info ? <p className="text-sm text-green-700 sm:col-span-2">{info}</p> : null}
        {error ? <p className="text-sm text-red-600 sm:col-span-2">{error}</p> : null}

        <button
          type="submit"
          className="w-full rounded-xl bg-violet-700 py-3 text-base font-semibold text-white sm:col-span-2 lg:max-w-sm"
        >
          {repeatWeekly ? 'Confirmar série de agendamentos' : 'Confirmar agendamento'}
        </button>
      </form>
    </div>
  )
}