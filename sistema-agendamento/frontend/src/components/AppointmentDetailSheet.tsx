import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { statusBadgeClass, statusLabel } from '../lib/appointmentStatus'
import { AppointmentAnamnesisBadges } from './AppointmentAnamnesisBadges'
import { AppointmentColorField } from './AppointmentColorField'
import { CourtesyField } from './CourtesyField'
import { AppointmentBillingBadge, PaymentField } from './PaymentField'
import { AppointmentWhatsAppActions } from './AppointmentWhatsAppActions'
import { AppointmentDateTimeFields } from './AppointmentDateTimeFields'
import { normalizeServiceName } from '../lib/serviceNames'
import { ServiceSelect } from './ServiceSelect'
import { datetimeLocalFieldToApi, formatDateTime, toDatetimeLocalField } from '../lib/datetime'
import { canAccessAllAppointments, canDeleteAppointment } from '../lib/roles'
import type { Anamnesis, Appointment, AppointmentStatus, Client, Service, User } from '../types'

type Props = {
  appointment: Appointment
  onClose: () => void
  onUpdated: (appt: Appointment) => void
  onDeleted: (appointmentId: number) => void
}

export function AppointmentDetailSheet({ appointment, onClose, onUpdated, onDeleted }: Props) {
  const { token, user, loading: authLoading } = useAuth()
  const [editing, setEditing] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [therapists, setTherapists] = useState<User[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [latestAnamnesis, setLatestAnamnesis] = useState<Anamnesis | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [form, setForm] = useState({
    client_id: String(appointment.client_id),
    therapist_id: String(appointment.therapist_id),
    service_name: appointment.service_name,
    starts_at: toDatetimeLocalField(appointment.starts_at),
    duration_minutes: String(appointment.duration_minutes),
    status: appointment.status,
    notes: appointment.notes ?? '',
    calendar_color: appointment.calendar_color ?? appointment.therapist_color ?? '#6366f1',
    is_courtesy: Boolean(appointment.is_courtesy),
    is_paid: Boolean(appointment.is_paid) && !appointment.is_courtesy,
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
      is_courtesy: Boolean(appointment.is_courtesy),
      is_paid: Boolean(appointment.is_paid) && !appointment.is_courtesy,
    })
    setEditing(false)
    setDeleteConfirmOpen(false)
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
    if (!form.service_name.trim()) {
      setError('Selecione ao menos um serviço')
      return
    }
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
        is_courtesy: form.is_courtesy,
        is_paid: form.is_courtesy ? false : form.is_paid,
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
  const showDelete = canDeleteAppointment(user, appointment)

  async function confirmDelete() {
    if (!token || !showDelete) return
    setError('')
    setBusy(true)
    try {
      await api.deleteAppointment(token, appointment.id)
      setDeleteConfirmOpen(false)
      onDeleted(appointment.id)
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir')
    } finally {
      setBusy(false)
    }
  }

  const footerBtn =
    'w-full rounded-xl px-3 py-2.5 text-center text-sm font-medium leading-snug transition-colors disabled:opacity-50 lg:w-auto lg:shrink-0 lg:px-4'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-2 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-3 lg:items-center lg:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-h-[min(90dvh,calc(100dvh-2.5rem))] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-t-4 bg-white shadow-xl sm:max-w-2xl lg:max-h-[90dvh] lg:max-w-3xl"
        style={{
          borderTopColor: appointment.calendar_color ?? appointment.therapist_color ?? '#6366f1',
        }}
      >
        {deleteConfirmOpen ? (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-900/40 p-4"
            role="presentation"
            onClick={() => {
              if (!busy) setDeleteConfirmOpen(false)
            }}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-appointment-title"
              aria-describedby="delete-appointment-desc"
              className="w-full max-w-sm rounded-2xl border border-zinc-200 border-t-4 border-t-red-500 bg-white p-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Exclusão permanente</p>
              <h3 id="delete-appointment-title" className="mt-1 text-lg font-semibold text-zinc-900">
                Remover este agendamento?
              </h3>
              <p id="delete-appointment-desc" className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
                {appointment.client_name ?? 'Cliente'}
                <span className="text-zinc-400"> · </span>
                {formatDateTime(appointment.starts_at)}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                Diferente de <strong className="font-medium text-zinc-600">cancelar o atendimento</strong>: o registro
                some da agenda e dos relatórios. A ação fica na auditoria e não pode ser desfeita.
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteConfirmOpen(false)}
                  className={`${footerBtn} w-full border border-zinc-200 bg-white px-5 text-zinc-800 sm:w-auto`}
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void confirmDelete()}
                  className={`${footerBtn} w-full bg-red-600 px-5 text-white hover:bg-red-700 sm:w-auto`}
                >
                  {busy ? 'Excluindo…' : 'Sim, excluir'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <div className="flex items-start justify-between border-b border-zinc-200 px-4 py-4 lg:px-6">
          <div>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(appointment.status)}`}>
              {statusLabel(appointment.status)}
            </span>
            <h2 className="mt-2 break-words text-lg font-semibold text-zinc-900 lg:text-xl">
              {appointment.service_name}
            </h2>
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
                  <span className="inline-flex shrink-0 flex-nowrap items-center gap-1">
                    <AppointmentBillingBadge appointment={appointment} />
                    <AppointmentAnamnesisBadges appointment={appointment} />
                  </span>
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
                  {latestAnamnesis.summary ? (
                    <p className="mt-2 text-sm">
                      <span className="font-medium">Resumo:</span> {latestAnamnesis.summary}
                    </p>
                  ) : null}
                  {latestAnamnesis.pain_points ? (
                    <p className="mt-1 text-sm">
                      <span className="font-medium">Anotações:</span> {latestAnamnesis.pain_points}
                    </p>
                  ) : null}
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
                  onChange={(e) => {
                    const therapistId = e.target.value
                    const therapist = therapists.find((t) => String(t.id) === therapistId)
                    setForm((f) => ({
                      ...f,
                      therapist_id: therapistId,
                      calendar_color: therapist?.calendar_color ?? f.calendar_color,
                    }))
                  }}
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
              <div className="block text-sm sm:col-span-2">
                Serviços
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
                    className="w-16 rounded-xl border border-zinc-300 px-2 py-2 text-center"
                  />
                </label>
                <AppointmentColorField
                  inline
                  value={form.calendar_color}
                  onChange={(calendar_color) => setForm((f) => ({ ...f, calendar_color }))}
                />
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

        <div className="border-t border-zinc-200 px-4 py-4 lg:px-6">
          {!editing ? (
            <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:justify-center lg:gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(true)}
                className={`${footerBtn} border border-zinc-200 bg-white text-zinc-800`}
              >
                {isFinal ? 'Reabrir / editar' : 'Editar'}
              </button>
              {!isFinal ? (
                <>
                  {appointment.status === 'scheduled' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchStatus('confirmed')}
                      className={`${footerBtn} border border-emerald-200 bg-emerald-50 text-emerald-900`}
                    >
                      Confirmar
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => patchStatus('completed')}
                    className={`${footerBtn} bg-emerald-700 text-white shadow-sm shadow-emerald-900/15`}
                  >
                    Marcar realizado
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => patchStatus('cancelled')}
                    className={`${footerBtn} border border-amber-200 bg-amber-50 text-amber-950`}
                  >
                    Cancelar atendimento
                  </button>
                </>
              ) : null}
              {showDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteConfirmOpen(true)}
                  className={`${footerBtn} border border-red-300 bg-red-50 text-red-800 hover:bg-red-100`}
                >
                  Excluir da agenda
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:justify-center lg:gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(false)}
                className={`${footerBtn} border border-zinc-200 bg-white text-zinc-800`}
              >
                Voltar
              </button>
              <button
                type="submit"
                form="edit-appointment-form"
                disabled={busy}
                className={`${footerBtn} bg-violet-700 font-semibold text-white shadow-sm shadow-violet-900/20`}
              >
                Salvar alterações
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
