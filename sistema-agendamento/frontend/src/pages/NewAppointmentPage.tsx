import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { AppointmentColorField } from '../components/AppointmentColorField'
import { AppointmentDateTimeFields } from '../components/AppointmentDateTimeFields'
import { ServiceSelect } from '../components/ServiceSelect'
import { datetimeLocalFieldToApi } from '../lib/datetime'
import type { AppointmentStatus, Client, Service, User } from '../types'
import { Link } from 'react-router-dom'

export function NewAppointmentPage() {
  const { token } = useAuth()
  const navigate = useNavigate()
  const [clients, setClients] = useState<Client[]>([])
  const [therapists, setTherapists] = useState<User[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    client_id: '',
    therapist_id: '',
    service_name: '',
    starts_at: '',
    duration_minutes: '',
    status: 'scheduled' as AppointmentStatus,
    notes: '',
    calendar_color: '#6366f1',
  })

  useEffect(() => {
    if (!token) return
    Promise.all([api.clients(token), api.therapists(token), api.services(token)]).then(([c, t, s]) => {
      setClients(c)
      setTherapists(t)
      setServices(s)
    })
  }, [token])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError('')
    try {
      await api.createAppointment(token, {
        client_id: Number(form.client_id),
        therapist_id: Number(form.therapist_id),
        service_name: form.service_name.trim(),
        starts_at: datetimeLocalFieldToApi(form.starts_at),
        duration_minutes: Number(form.duration_minutes),
        status: form.status,
        notes: form.notes.trim() || null,
        calendar_color: form.calendar_color,
      })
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
        <label className="block text-sm">
          Cliente
          <select
            required
            value={form.client_id}
            onChange={(e) => setForm((f) => ({ ...f, client_id: e.target.value }))}
            className="field-select mt-1"
          >
            <option value="">Selecione</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </select>
        </label>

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

        <AppointmentDateTimeFields
          value={form.starts_at}
          onChange={(starts_at) => setForm((f) => ({ ...f, starts_at }))}
        />

        <label className="block text-sm">
          <span className="flex flex-wrap items-center justify-between gap-2">
            Servico
            <Link to="/servicos" className="text-xs font-medium text-violet-700 hover:text-violet-900">
              Gerenciar servicos
            </Link>
          </span>
          <ServiceSelect
            required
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
        </label>

        <label className="block text-sm">
          Duracao (min)
          <input
            type="number"
            min={15}
            max={240}
            step={15}
            required
            value={form.duration_minutes}
            onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3 text-base"
          />
        </label>

        <AppointmentColorField
          className="sm:col-span-2"
          value={form.calendar_color}
          onChange={(calendar_color) => setForm((f) => ({ ...f, calendar_color }))}
        />

        <label className="block text-sm sm:col-span-2">
          Observacoes
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2 lg:px-4"
          />
        </label>

        {error ? (
          <p className="text-sm text-red-600 sm:col-span-2">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="w-full rounded-xl bg-violet-700 py-3 text-base font-semibold text-white sm:col-span-2 lg:max-w-sm"
        >
          Confirmar agendamento
        </button>
      </form>
    </div>
  )
}
