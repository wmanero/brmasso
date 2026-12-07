import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'

type Category = 'bug' | 'improvement' | 'other'

const CATEGORY_OPTIONS: Array<{ value: Category; label: string; hint: string }> = [
  { value: 'bug', label: 'Bug / algo quebrou', hint: 'Descreva o que tentou fazer e o que aconteceu.' },
  {
    value: 'improvement',
    label: 'Sugestão de melhoria',
    hint: 'Ideias para facilitar o dia a dia na agenda.',
  },
  { value: 'other', label: 'Outro assunto', hint: 'Dúvidas sobre o sistema ou pedido de ajuda.' },
]

export function SupportPage() {
  const { token, user } = useAuth()
  const [category, setCategory] = useState<Category>('bug')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    setSubmitting(true)
    setSuccess('')
    setError('')
    try {
      const result = await api.sendSupportTicket(token, {
        category,
        subject: subject.trim(),
        message: message.trim(),
        page_url: typeof window !== 'undefined' ? window.location.href : null,
      })
      setSuccess(result.message)
      setSubject('')
      setMessage('')
      setCategory('bug')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 lg:max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Suporte</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          Envie bugs, ideias ou dúvidas para a equipe de desenvolvimento. Resposta pelo e-mail{' '}
          <span className="font-medium text-zinc-800">{user?.email}</span> quando necessário.
        </p>
        <Link to="/conta" className="mt-2 inline-block text-sm font-medium text-violet-700 hover:text-violet-900">
          ← Voltar para minha conta
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6"
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-zinc-900">Tipo de mensagem</legend>
          {CATEGORY_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition-colors ${
                category === opt.value ? 'border-violet-300 bg-violet-50' : 'border-zinc-200 bg-white'
              }`}
            >
              <input
                type="radio"
                name="support-category"
                value={opt.value}
                checked={category === opt.value}
                onChange={() => setCategory(opt.value)}
                className="mt-1 h-4 w-4 accent-violet-700"
              />
              <span>
                <span className="block text-sm font-medium text-zinc-900">{opt.label}</span>
                {category === opt.value ? (
                  <span className="mt-0.5 block text-xs text-zinc-600">{opt.hint}</span>
                ) : null}
              </span>
            </label>
          ))}
        </fieldset>

        <label className="block text-sm">
          Assunto resumido
          <input
            required
            minLength={3}
            maxLength={120}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Ex.: Agenda não carrega na segunda-feira"
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
          />
        </label>

        <label className="block text-sm">
          Descrição
          <textarea
            required
            minLength={10}
            maxLength={4000}
            rows={7}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Quanto mais detalhes (passos, horário, celular ou computador), mais rápido conseguimos ajudar."
            className="mt-1 w-full resize-y rounded-xl border border-zinc-300 px-3 py-3"
          />
          <span className="mt-1 block text-xs text-zinc-500">{message.length}/4000 caracteres</span>
        </label>

        {success ? <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{success}</p> : null}
        {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-60"
        >
          {submitting ? 'Enviando…' : 'Enviar para o suporte'}
        </button>
      </form>
    </div>
  )
}