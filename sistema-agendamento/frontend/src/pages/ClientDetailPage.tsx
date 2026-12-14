import type { FormEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { formatBirthdayDayMonth, turningAge } from '../lib/birthday'
import { formatDateTime } from '../lib/datetime'
import { ClientDuplicateToast } from '../components/ClientDuplicateToast'
import { getClientDuplicateChecks } from '../lib/clientDuplicates'
import { emailFieldError, formatBrazilPhone, formatPersonName } from '../lib/formatters'
import type { Anamnesis, Client } from '../types'

export function ClientDetailPage() {
  const { id } = useParams()
  const clientId = Number(id)
  const navigate = useNavigate()
  const { token } = useAuth()
  const [client, setClient] = useState<Client | null>(null)
  const [anamneses, setAnamneses] = useState<Anamnesis[]>([])
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    birth_date: '',
    notes: '',
  })
  const [anamnesisForm, setAnamnesisForm] = useState({ summary: '', pain_points: '', contraindications: '' })
  const [profileMessage, setProfileMessage] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [allClients, setAllClients] = useState<Client[]>([])

  useEffect(() => {
    if (!token || !clientId) return
    Promise.all([api.client(token, clientId), api.anamneses(token, clientId), api.clients(token)])
      .then(([c, list, clients]) => {
        setClient(c)
        setAllClients(clients)
        setProfileForm({
          full_name: c.full_name,
          phone: c.phone,
          email: c.email ?? '',
          birth_date: c.birth_date ?? '',
          notes: c.notes ?? '',
        })
        setAnamneses(list)
      })
      .catch(() => setError('Cliente não encontrado'))
  }, [token, clientId])

  const duplicateChecks = useMemo(
    () => getClientDuplicateChecks(allClients, profileForm, clientId),
    [allClients, profileForm, clientId],
  )

  async function handleProfileSave(event: FormEvent) {
    event.preventDefault()
    if (!token || !client) return
    setProfileMessage('')
    setError('')
    const emailErr = emailFieldError(profileForm.email, true)
    setEmailError(emailErr)
    if (emailErr) return
    if (duplicateChecks.blocked) return
    setProfileSaving(true)
    try {
      const updated = await api.updateClient(token, clientId, {
        full_name: profileForm.full_name.trim(),
        phone: profileForm.phone.trim(),
        email: profileForm.email.trim() || null,
        birth_date: profileForm.birth_date.trim() || null,
        notes: profileForm.notes.trim() || null,
      })
      setClient(updated)
      setProfileForm({
        full_name: updated.full_name,
        phone: updated.phone,
        email: updated.email ?? '',
        birth_date: updated.birth_date ?? '',
        notes: updated.notes ?? '',
      })
      setProfileMessage('Dados do cliente atualizados')
      const clients = await api.clients(token)
      setAllClients(clients)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar cliente')
    } finally {
      setProfileSaving(false)
    }
  }

  async function handleDelete() {
    if (!token || !client) return
    const ok = window.confirm(
      `Excluir o cadastro de ${client.full_name}? Esta ação não pode ser desfeita.`,
    )
    if (!ok) return
    setError('')
    setDeleting(true)
    try {
      await api.deleteClient(token, clientId)
      navigate('/clientes', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir cliente')
    } finally {
      setDeleting(false)
    }
  }

  async function handleAnamnesis(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError('')
    setMessage('')
    const summary = anamnesisForm.summary.trim()
    const pain_points = anamnesisForm.pain_points.trim()
    if (!summary && !pain_points) {
      setError('Preencha o resumo ou as anotações')
      return
    }
    try {
      await api.createAnamnesis(token, clientId, {
        summary,
        pain_points,
        contraindications: anamnesisForm.contraindications.trim() || null,
      })
      setAnamnesisForm({ summary: '', pain_points: '', contraindications: '' })
      setMessage('Anamnese registrada')
      const list = await api.anamneses(token, clientId)
      setAnamneses(list)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar anamnese')
    }
  }

  if (!client) {
    return (
      <div>
        <p className="text-sm text-zinc-500">{error || 'Carregando…'}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5 lg:space-y-6">
      <ClientDuplicateToast checks={duplicateChecks} open />
      <div className="flex flex-col gap-3 rounded-2xl border border-violet-100 bg-violet-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 lg:text-2xl">{client.full_name}</h1>
          <p className="mt-1 text-sm text-zinc-600">Ficha do cliente com anamnese e agendamento</p>
        </div>
        <Link
          to={`/novo-agendamento?client_id=${client.id}`}
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800"
        >
          Agendar atendimento
        </Link>
      </div>
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 xl:gap-10">
        <div className="space-y-5">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6">
            <h2 className="text-lg font-semibold text-zinc-900">Dados do cliente</h2>
            <form onSubmit={handleProfileSave} className="mt-4 space-y-3">
              <label className="block text-sm">
                Nome completo
                <input
                  required
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm((f) => ({ ...f, full_name: formatPersonName(e.target.value) }))}
                  autoComplete="name"
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                />
              </label>
              <label className="block text-sm">
                Telefone
                <input
                  required
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((f) => ({ ...f, phone: formatBrazilPhone(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                />
              </label>
              <label className="block text-sm">
                E-mail (opcional)
                <input
                  type="email"
                  autoComplete="email"
                  value={profileForm.email}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, email: e.target.value }))
                    if (emailError) setEmailError(null)
                  }}
                  onBlur={() => setEmailError(emailFieldError(profileForm.email, true))}
                  aria-invalid={emailError ? true : undefined}
                  className={`mt-1 w-full rounded-xl border px-3 py-2 ${
                    emailError ? 'border-red-400' : 'border-zinc-300'
                  }`}
                />
                {emailError ? <span className="mt-1 block text-xs text-red-600">{emailError}</span> : null}
              </label>
              <label className="block text-sm">
                Data de nascimento
                <input
                  type="date"
                  value={profileForm.birth_date}
                  onChange={(e) => setProfileForm((f) => ({ ...f, birth_date: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                />
              </label>
              {profileForm.birth_date ? (
                <p className="text-xs text-zinc-500">
                  Aniversário em {formatBirthdayDayMonth(profileForm.birth_date)}
                  {turningAge(profileForm.birth_date) !== null
                    ? ` · completa ${turningAge(profileForm.birth_date)} anos este ano`
                    : null}
                </p>
              ) : null}
              <label className="block text-sm">
                Observações
                <textarea
                  rows={3}
                  value={profileForm.notes}
                  onChange={(e) => setProfileForm((f) => ({ ...f, notes: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                />
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={profileSaving || duplicateChecks.blocked}
                  className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {profileSaving ? 'Salvando…' : 'Salvar alterações'}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 disabled:opacity-60"
                >
                  {deleting ? 'Excluindo…' : 'Excluir cliente'}
                </button>
              </div>
              {profileMessage ? <p className="text-sm text-green-700">{profileMessage}</p> : null}
              <p className="text-xs text-zinc-500">
                Exclusão só é permitida se o cliente não tiver agendamentos no sistema.
              </p>
            </form>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6">
            <h3 className="text-lg font-semibold text-zinc-900">Nova anamnese (simples)</h3>
            <form onSubmit={handleAnamnesis} className="mt-4 space-y-4">
              <p className="text-xs text-zinc-500">
                Preencha o resumo ou as anotações gerais (pelo menos um dos dois).
              </p>
              <label className="block text-sm lg:text-base">
                Resumo / Queixa Principal
                <textarea
                  rows={3}
                  value={anamnesisForm.summary}
                  onChange={(e) => setAnamnesisForm((f) => ({ ...f, summary: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-zinc-300 px-3 py-2.5 lg:px-4"
                />
              </label>
              <label className="block text-sm lg:text-base">
                Anotações Gerais
                <textarea
                  rows={3}
                  value={anamnesisForm.pain_points}
                  onChange={(e) => setAnamnesisForm((f) => ({ ...f, pain_points: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-zinc-300 px-3 py-2.5 lg:px-4"
                />
              </label>
              <label className="block text-sm lg:text-base">
                Contraindicações
                <textarea
                  rows={2}
                  value={anamnesisForm.contraindications}
                  onChange={(e) => setAnamnesisForm((f) => ({ ...f, contraindications: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-zinc-300 px-3 py-2.5 lg:px-4"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white lg:max-w-xs"
              >
                Salvar anamnese
              </button>
            </form>
            {message ? <p className="mt-3 text-sm text-green-700">{message}</p> : null}
            {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
          </section>
        </div>

        <section className="space-y-4">
          <h3 className="text-lg font-semibold text-zinc-900 lg:text-xl">Histórico</h3>
          {anamneses.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500">
              Nenhuma anamnese ainda.
            </p>
          ) : (
            <div className="space-y-3 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:pr-2">
              {anamneses.map((item) => (
                <article key={item.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6">
                  <p className="text-xs text-zinc-500 lg:text-sm">{formatDateTime(item.submitted_at)}</p>
                  {item.summary ? (
                    <p className="mt-3 text-sm leading-relaxed lg:text-base">
                      <span className="font-medium text-zinc-800">Resumo:</span> {item.summary}
                    </p>
                  ) : null}
                  {item.pain_points ? (
                    <p className="mt-2 text-sm leading-relaxed lg:text-base">
                      <span className="font-medium text-zinc-800">Anotações:</span> {item.pain_points}
                    </p>
                  ) : null}
                  {item.contraindications ? (
                    <p className="mt-2 text-sm leading-relaxed lg:text-base">
                      <span className="font-medium text-zinc-800">Contraindicações:</span> {item.contraindications}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}