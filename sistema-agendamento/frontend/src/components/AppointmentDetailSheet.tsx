import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { statusBadgeClass, statusLabel } from '../lib/appointmentStatus'
import { AppointmentAnamnesisBadges } from './AppointmentAnamnesisBadges'
import { AppointmentColorField } from './AppointmentColorField'
import { AppointmentWhatsAppActions } from './AppointmentWhatsAppActions'
import { AppointmentDateTimeFields } from './AppointmentDateTimeFields'
import { normalizeServiceName, ServiceSelect } from './ServiceSelect'
import { datetimeLocalFieldToApi, formatDateTime, toDatetimeLocalField } from '../lib/datetime'
import { canAccessAllAppointments } from '../lib/roles'
import type { Anamnesis, Appointment, AppointmentStatus, Client, Service, User } from '../types'

type Props = {
  appointment: Appointment
  onClose: () => void
  onUpdated: (appt: Appointment) => void
}

export function AppointmentDetailSheet({ appointment, onClose, onUpdated }: Props) {
  const { token, user, loading: authLoading } = useAuth()
  const [editing, setEditing] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [therapists, setTherapists] = useState<User[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [latestAnamnesis, setLatestAnamnesis] = useState<Anamnesis | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    client_id: String(appointment.client_id),
    therapist_id: String(appointment.therapist_id),
    service_name: appointment.service_name,
    starts_at: toDatetimeLocalField(appointment.starts_at),
    duration_minutes: String(appointment.duration_minutes),
    status: appointment.status,
    notes: appointment.notes ?? '',
    calendar_color: appointment.calendar_color ?? appointment.therapist_color ?? '#6366f1',
  })

  useEffect(() => {
    setForm({
      client_id: String(appointment.client_id),
      therapist_id: String(appointment.therapist_id),
      service_name: appointment.service_name,
      starts_at: toDatetimeLocalField(appointment.starts_at),
      duration_minutes: String(appointment.duration_minutes),
      status: appointment.status,
      notes: appointment.notes ?? '',
      calendar_color: appointment.calendar_color ?? appointment.therapist_color ?? '#6366f1',
    })
    setEditing(false)
  }, [appointment.id])

  useEffect(() => {
    if (!token) return
    Promise.all([
      api.clients(token),
      api.therapists(token),
      api.services(token, true),
      api.anamneses(token, appointment.client_id),
    ]).then(([c, t, s, anamneses]) => {
      setClients(c)
      setTherapists(t)
      setServices(s)
      setLatestAnamnesis(anamneses[0] ?? null)
      setForm((f) => ({
        ...f,
        service_name: normalizeServiceName(appointment.service_name, s),
      }))
    })
  }, [token, appointment.client_id, appointment.service_name])

  async function patchStatus(status: AppointmentStatus) {
    if (!token) return
    setError('')
    setBusy(true)
    try {
      const updated = await api.updateAppointment(token, appointment.id, { status })
      onUpdated(updated)
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao atualizar')
    } finally {
      setBusy(false)
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError('')
    setBusy(true)
    try {
      const updated = await api.updateAppointment(token, appointment.id, {
        client_id: Number(form.client_id),
        therapist_id: Number(form.therapist_id),
        service_name: form.service_name.trim(),
        starts_at: datetimeLocalFieldToApi(form.starts_at),
        duration_minutes: Number(form.duration_minutes),
        status: form.status,
        notes: form.notes.trim() || null,
        calendar_color: form.calendar_color,
      })
      onUpdated(updated)
      setEditing(false)
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar')
    } finally {
      setBusy(false)
    }
  }

  const isFinal = appointment.status === 'cancelled' || appointment.status === 'completed'

  const footerActionBtn =
    'min-w-0 flex-1 rounded-xl px-2 py-2.5 text-center text-xs font-medium leading-snug disabled:opacity-50 lg:flex-none lg:px-4 lg:text-sm lg:leading-normal'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:items-center lg:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[min(90dvh,calc(100dvh-2.5rem))] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-t-4 bg-white shadow-xl lg:max-h-[90dvh] lg:max-w-2xl"
        style={{
          borderTopColor: appointment.calendar_color ?? appointment.therapist_color ?? '#6366f1',
        }}
      >
        <div className="flex items-start justify-between border-b border-zinc-200 px-4 py-4 lg:px-6">
          <div>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(appointment.status)}`}>
              {statusLabel(appointment.status)}
            </span>
            <h2 className="mt-2 text-lg font-semibold text-zinc-900 lg:text-xl">{appointment.service_name}</h2>
            <p className="text-sm text-zinc-600">{formatDateTime(appointment.starts_at)} · {appointment.duration_minutes} min</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-semibold text-zinc-800 shadow-sm active:bg-zinc-100 lg:min-h-0 lg:border-0 lg:bg-transparent lg:px-2 lg:py-1 lg:text-2xl lg:font-normal lg:text-zinc-500 lg:shadow-none lg:hover:bg-zinc-100"
          >
            <span className="lg:hidden">Fechar</span>
            <span className="hidden lg:inline" aria-hidden>
              ×
            </span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 lg:px-6">
          {!editing ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-zinc-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium uppercase text-zinc-500">Cliente</p>
                  <AppointmentAnamnesisBadges appointment={appointment} />
                </div>
                <p className="mt-0.5 font-medium text-zinc-900">{appointment.client_name}</p>
                <Link
                  to={`/clientes/${appointment.client_id}`}
                  className="mt-1 inline-block text-sm text-violet-700 hover:underline"
                  onClick={onClose}
                >
                  Ver ficha e anamnese →
                </Link>
                <AppointmentWhatsAppActions
                  appointment={appointment}
                  loggedInUserId={user?.id}
                  authLoading={authLoading}
                  therapistWhatsappDisplay={
                    canAccessAllAppointments(user) ? null : user?.whatsapp_phone
                  }
                  therapistFullName={
                    canAccessAllAppointments(user)
                      ? appointment.therapist_name
                      : user?.full_name
                  }
                  whatsappTemplates={
                    canAccessAllAppointments(user) ? null : user?.whatsapp_templates
                  }
                  allowAllTherapists={canAccessAllAppointments(user)}
                />
              </div>
              <div className="rounded-xl bg-zinc-50 p-4">
                <p className="text-xs font-medium uppercase text-zinc-500">Profissional</p>
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-zinc-200"
                    style={{
                      backgroundColor:
                        appointment.calendar_color ?? appointment.therapist_color ?? '#6366f1',
                    }}
                    aria-hidden
                  />
                  <p className="font-medium text-zinc-900">{appointment.therapist_name}</p>
                </div>
              </div>
              {appointment.notes ? (
                <div className="rounded-xl bg-zinc-50 p-4">
                  <p className="text-xs font-medium uppercase text-zinc-500">Observações</p>
                  <p className="text-sm text-zinc-700">{appointment.notes}</p>
                </div>
              ) : null}
              {latestAnamnesis ? (
                <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-4">
                  <p className="text-xs font-medium uppercase text-violet-800">Última anamnese</p>
                  <p className="mt-2 text-sm">
                    <span className="font-medium">Resumo:</span> {latestAnamnesis.summary}
                  </p>
                  <p className="mt-1 text-sm">
                    <span className="font-medium">Dores:</span> {latestAnamnesis.pain_points}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-zinc-500">Sem anamnese cadastrada para este cliente.</p>
              )}
            </div>
          ) : (
            <form id="edit-appointment-form" onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                Cliente
                <select
                  required
                  value={form.client_id}
                  onChange={(e) => setForm((f) => ({ ...f, client_id: e.target.value }))}
                  className="field-select mt-1 py-2"
                >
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
                  onChange={(e) => setForm((f) => ({ ...f, therapist_id: e.target.value }))}
                  className="field-select mt-1 py-2"
                >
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
                Serviço
                <ServiceSelect
                  required
                  allowLegacy
                  services={services}
                  value={form.service_name}
                  className="field-select mt-1 py-2"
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
                Duração (min)
                <input
                  type="number"
                  min={1}
                  required
                  value={form.duration_minutes}
                  onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                />
              </label>
              <AppointmentColorField
                className="sm:col-span-2"
                value={form.calendar_color}
                onChange={(calendar_color) => setForm((f) => ({ ...f, calendar_color }))}
              />
              <label className="block text-sm">
                Status
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as AppointmentStatus }))}
                  className="field-select mt-1 py-2"
                >
                  <option value="scheduled">Agendado</option>
                  <option value="confirmed">Confirmado</option>
                  <option value="completed">Realizado</option>
                  <option value="cancelled">Cancelado</option>
                </select>
              </label>
              <label className="block text-sm sm:col-span-2">
                Observações
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                />
              </label>
            </form>
          )}
          {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
        </div>

        <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-4 lg:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-zinc-300 bg-white py-3 text-base font-semibold text-zinc-800 shadow-sm active:bg-zinc-50 lg:hidden"
          >
            Fechar detalhe
          </button>
          <div className="flex flex-nowrap gap-2 lg:flex-wrap">
            {!editing ? (
              <>
                {!isFinal ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing(true)}
                      className={`${footerActionBtn} border border-zinc-200`}
                    >
                      Editar
                    </button>
                    {appointment.status === 'scheduled' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => patchStatus('confirmed')}
                        className={`${footerActionBtn} border border-emerald-200 bg-emerald-50 text-emerald-800`}
                      >
                        Confirmar
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchStatus('completed')}
                      className={`${footerActionBtn} bg-emerald-700 text-white`}
                    >
                      <span className="lg:hidden">Realizado</span>
                      <span className="hidden lg:inline">Marcar realizado</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchStatus('cancelled')}
                      className={`${footerActionBtn} bg-red-600 text-white`}
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditing(true)}
                    className={`${footerActionBtn} border border-zinc-200 lg:flex-none`}
                  >
                    <span className="lg:hidden">Editar</span>
                    <span className="hidden lg:inline">Reabrir / editar</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditing(false)}
                  className={`${footerActionBtn} border border-zinc-200`}
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  form="edit-appointment-form"
                  disabled={busy}
                  className={`${footerActionBtn} bg-violet-700 font-semibold text-white`}
                >
                  <span className="lg:hidden">Salvar</span>
                  <span className="hidden lg:inline">Salvar alterações</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
