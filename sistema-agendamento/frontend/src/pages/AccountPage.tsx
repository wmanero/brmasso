import { Link } from 'react-router-dom'
import type { FormEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { isStaffAdmin } from '../lib/roles'
import { formatBrazilPhone, formatPersonName } from '../lib/formatters'
import {
  buildAppointmentWhatsAppMessage,
  DEFAULT_WHATSAPP_TEMPLATES,
  mergeWhatsAppTemplates,
  WHATSAPP_TEMPLATE_LABELS,
  WHATSAPP_TEMPLATE_VARIABLES,
} from '../lib/whatsappTemplates'
import type { Appointment, WhatsAppTemplateKind, WhatsAppTemplates } from '../types'

const PREVIEW_APPOINTMENT: Appointment = {
  id: 0,
  client_id: 0,
  therapist_id: 0,
  service_name: 'Massagem relaxante',
  starts_at: '2026-06-15T14:30:00',
  duration_minutes: 60,
  status: 'scheduled',
  notes: null,
  client_name: 'Maria Silva',
  client_phone: '(11) 98765-4321',
  therapist_name: 'Profissional',
}

export function AccountPage() {
  const { token, user, setUserProfile } = useAuth()
  const [fullName, setFullName] = useState('')
  const [calendarColor, setCalendarColor] = useState('#7c3aed')
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileSubmitting, setProfileSubmitting] = useState(false)

  const [templateKind, setTemplateKind] = useState<WhatsAppTemplateKind>('confirmation')
  const [templates, setTemplates] = useState<WhatsAppTemplates>(DEFAULT_WHATSAPP_TEMPLATES)
  const [templatesMessage, setTemplatesMessage] = useState('')
  const [templatesError, setTemplatesError] = useState('')
  const [templatesSubmitting, setTemplatesSubmitting] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordSubmitting, setPasswordSubmitting] = useState(false)

  useEffect(() => {
    if (!user) return
    setFullName(user.full_name)
    setCalendarColor(user.calendar_color)
    setWhatsappPhone(user.whatsapp_phone ?? '')
    setTemplates(mergeWhatsAppTemplates(user.whatsapp_templates))
  }, [user])

  const previewMessage = useMemo(() => {
    const appt: Appointment = {
      ...PREVIEW_APPOINTMENT,
      therapist_name: fullName.trim() || user?.full_name || PREVIEW_APPOINTMENT.therapist_name,
    }
    return buildAppointmentWhatsAppMessage(
      templateKind,
      appt,
      templates,
      whatsappPhone.trim() || user?.whatsapp_phone,
      fullName.trim() || user?.full_name,
    )
  }, [templateKind, templates, fullName, whatsappPhone, user])

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setProfileMessage('')
    setProfileError('')
    setProfileSubmitting(true)
    try {
      const updated = await api.updateProfile(token, {
        full_name: fullName.trim(),
        calendar_color: calendarColor,
        whatsapp_phone: whatsappPhone.trim() || null,
      })
      setUserProfile(updated)
      setProfileMessage('Perfil atualizado')
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : 'Não foi possível salvar o perfil')
    } finally {
      setProfileSubmitting(false)
    }
  }

  async function handleTemplatesSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token || !user) return
    setTemplatesMessage('')
    setTemplatesError('')
    setTemplatesSubmitting(true)
    try {
      const saved = await api.updateWhatsappTemplates(token, templates)
      setTemplates(saved)
      setUserProfile({ ...user, whatsapp_templates: saved })
      setTemplatesMessage('Mensagens do WhatsApp salvas')
    } catch (err) {
      setTemplatesError(err instanceof ApiError ? err.message : 'Não foi possível salvar as mensagens')
    } finally {
      setTemplatesSubmitting(false)
    }
  }

  function insertVariable(key: string) {
    const token = `{{${key}}}`
    setTemplates((prev) => ({
      ...prev,
      [templateKind]: `${prev[templateKind]}${prev[templateKind].endsWith('\n') || !prev[templateKind] ? '' : ' '}${token}`,
    }))
  }

  function resetTemplatesToDefault() {
    if (!window.confirm('Restaurar os três modelos para o texto padrão do sistema?')) return
    setTemplates(DEFAULT_WHATSAPP_TEMPLATES)
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setPasswordMessage('')
    setPasswordError('')
    if (newPassword !== confirmPassword) {
      setPasswordError('A nova senha e a confirmação não coincidem')
      return
    }
    setPasswordSubmitting(true)
    try {
      await api.changePassword(token, currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordMessage('Senha alterada com sucesso')
    } catch (err) {
      setPasswordError(err instanceof ApiError ? err.message : 'Não foi possível alterar a senha')
    } finally {
      setPasswordSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 lg:max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Minha conta</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">E-mail de login: {user?.email}</p>
        <div className="mt-2 flex flex-col gap-1 text-sm lg:flex-row lg:gap-4">
          <Link to="/relatorios" className="font-medium text-violet-700 hover:text-violet-900">
            Relatórios e auditoria →
          </Link>
          <Link to="/suporte" className="font-medium text-violet-700 hover:text-violet-900">
            Suporte (bugs e melhorias) →
          </Link>
          {user && isStaffAdmin(user) ? (
            <Link to="/usuarios" className="font-medium text-violet-700 hover:text-violet-900">
              Usuários do sistema →
            </Link>
          ) : null}
        </div>
      </div>

      <form
        onSubmit={handleProfileSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6"
      >
        <h3 className="font-semibold text-zinc-900">Meu perfil</h3>
        <p className="text-sm text-zinc-600">
          Nome, cor na agenda e WhatsApp para enviar confirmação aos clientes dos seus atendimentos.
        </p>
        <label className="block text-sm">
          Nome completo
          <input
            required
            minLength={2}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(formatPersonName(e.target.value))}
            autoComplete="name"
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
          />
        </label>
        <label className="block text-sm">
          Cor na agenda
          <div className="mt-2 flex items-center gap-3">
            <input
              type="color"
              value={calendarColor}
              onChange={(e) => setCalendarColor(e.target.value)}
              className="h-11 w-14 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
            />
            <input
              type="text"
              value={calendarColor}
              onChange={(e) => setCalendarColor(e.target.value)}
              pattern="^#[0-9A-Fa-f]{6}$"
              className="flex-1 rounded-xl border border-zinc-300 px-3 py-2 font-mono text-sm uppercase"
              aria-label="Código hexadecimal da cor"
            />
            <span
              className="h-10 w-10 shrink-0 rounded-full border border-zinc-200"
              style={{ backgroundColor: calendarColor }}
              aria-hidden
            />
          </div>
        </label>
        <label className="block text-sm">
          WhatsApp profissional
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(11) 98765-4321"
            value={whatsappPhone}
            onChange={(e) => setWhatsappPhone(formatBrazilPhone(e.target.value))}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
          />
          <span className="mt-1 block text-xs text-zinc-500">
            Aparece na mensagem de confirmação. O envio abre no WhatsApp logado neste aparelho.
          </span>
        </label>
        {profileMessage ? <p className="text-sm text-green-700">{profileMessage}</p> : null}
        {profileError ? <p className="text-sm text-red-600">{profileError}</p> : null}
        <button
          type="submit"
          disabled={profileSubmitting}
          className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white disabled:opacity-60 lg:max-w-xs"
        >
          {profileSubmitting ? 'Salvando…' : 'Salvar perfil'}
        </button>
      </form>

      <form
        onSubmit={handleTemplatesSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6"
      >
        <h3 className="font-semibold text-zinc-900">Mensagens do WhatsApp</h3>
        <p className="text-sm text-zinc-600">
          Cada profissional pode personalizar confirmação, lembrete e cancelamento. Use as variáveis abaixo; a
          pré-visualização usa um agendamento de exemplo.
        </p>

        <div className="flex flex-wrap gap-2">
          {(['confirmation', 'reminder', 'cancellation'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setTemplateKind(kind)}
              className={`rounded-xl px-3 py-2 text-sm font-medium ${
                templateKind === kind
                  ? 'bg-violet-100 text-violet-900 ring-1 ring-violet-300'
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {WHATSAPP_TEMPLATE_LABELS[kind]}
            </button>
          ))}
        </div>

        <label className="block text-sm">
          Texto — {WHATSAPP_TEMPLATE_LABELS[templateKind]}
          <textarea
            required
            minLength={10}
            maxLength={4000}
            rows={12}
            value={templates[templateKind]}
            onChange={(e) => setTemplates((prev) => ({ ...prev, [templateKind]: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3 font-mono text-sm leading-relaxed"
          />
        </label>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Inserir variável</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {WHATSAPP_TEMPLATE_VARIABLES.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => insertVariable(key)}
                title={label}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs text-zinc-800 hover:bg-white"
              >
                {`{{${key}}}`}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-zinc-800">Pré-visualização</p>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-800">
            {previewMessage}
          </pre>
        </div>

        {templatesMessage ? <p className="text-sm text-green-700">{templatesMessage}</p> : null}
        {templatesError ? <p className="text-sm text-red-600">{templatesError}</p> : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={templatesSubmitting}
            className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:min-w-[10rem]"
          >
            {templatesSubmitting ? 'Salvando…' : 'Salvar mensagens'}
          </button>
          <button
            type="button"
            onClick={resetTemplatesToDefault}
            className="rounded-xl border border-zinc-200 px-5 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Restaurar padrão
          </button>
        </div>
      </form>

      <form
        onSubmit={handlePasswordSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6"
      >
        <h3 className="font-semibold text-zinc-900">Alterar senha</h3>
        <label className="block text-sm">
          Senha atual
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
          />
        </label>
        <label className="block text-sm">
          Nova senha
          <input
            type="password"
            required
            minLength={4}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
          />
        </label>
        <label className="block text-sm">
          Confirmar nova senha
          <input
            type="password"
            required
            minLength={4}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
          />
        </label>
        {passwordMessage ? <p className="text-sm text-green-700">{passwordMessage}</p> : null}
        {passwordError ? <p className="text-sm text-red-600">{passwordError}</p> : null}
        <button
          type="submit"
          disabled={passwordSubmitting}
          className="w-full rounded-xl bg-violet-700 py-3 text-sm font-semibold text-white disabled:opacity-60 lg:max-w-xs"
        >
          {passwordSubmitting ? 'Salvando…' : 'Atualizar senha'}
        </button>
      </form>
    </div>
  )
}