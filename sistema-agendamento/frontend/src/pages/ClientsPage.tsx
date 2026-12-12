import type { FormEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ListLoadingSpinner, LoadMoreSentinel } from '../components/ListLoadingSpinner'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { emailFieldError, formatBrazilPhone, formatPersonName } from '../lib/formatters'
import { LIST_PAGE_SIZE } from '../lib/listPaging'
import type { Client } from '../types'

export function ClientsPage() {
  const { token } = useAuth()
  const [clients, setClients] = useState<Client[]>([])
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const loadingMoreRef = useRef(false)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', birth_date: '', notes: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query.trim()), 250)
    return () => window.clearTimeout(handle)
  }, [query])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setLoading(true)
    setError('')
    setClients([])
    setHasMore(false)
    api
      .clientPage(token, { q: debouncedQuery, limit: LIST_PAGE_SIZE, offset: 0 })
      .then((page) => {
        if (cancelled) return
        setClients(page.items)
        setHasMore(page.has_more)
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar clientes')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token, debouncedQuery, reloadKey])

  const loadMore = useCallback(() => {
    if (!token || !hasMore || loading || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    api
      .clientPage(token, { q: debouncedQuery, limit: LIST_PAGE_SIZE, offset: clients.length })
      .then((page) => {
        setClients((prev) => {
          const seen = new Set(prev.map((client) => client.id))
          return [...prev, ...page.items.filter((client) => !seen.has(client.id))]
        })
        setHasMore(page.has_more)
      })
      .catch(() => setError('Não foi possível carregar mais clientes'))
      .finally(() => {
        loadingMoreRef.current = false
        setLoadingMore(false)
      })
  }, [token, hasMore, loading, debouncedQuery, clients.length])

  async function handleExport() {
    if (!token || exporting) return
    setExporting(true)
    setError('')
    try {
      await api.downloadClientsExport(token)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível exportar clientes')
    } finally {
      setExporting(false)
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setMessage('')
    setError('')
    const emailErr = emailFieldError(form.email, true)
    setEmailError(emailErr)
    if (emailErr) return
    try {
      await api.createClient(token, {
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        birth_date: form.birth_date.trim() || null,
        notes: form.notes.trim() || null,
      })
      setForm({ full_name: '', phone: '', email: '', birth_date: '', notes: '' })
      setShowForm(false)
      setMessage('Cliente cadastrado')
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao cadastrar')
    }
  }

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        <div className="min-w-0 space-y-2">
          <h2 className="text-xl font-semibold lg:text-2xl">Clientes</h2>
          <p className="text-sm leading-relaxed text-zinc-600 lg:text-base">
            Busque e abra a ficha com anamnese
          </p>
          <Link
            to="/aniversariantes"
            className="inline-block pt-1 text-sm font-medium text-violet-700 hover:text-violet-900"
          >
            Ver aniversariantes do mês →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:shrink-0 lg:flex-wrap lg:justify-end lg:gap-2">
          <button
            type="button"
            onClick={() => handleExport()}
            disabled={exporting}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
          >
            {exporting ? 'Exportando…' : 'Exportar CSV'}
          </button>
          <Link
            to="/clientes/importar"
            className="rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-violet-800 shadow-sm hover:bg-violet-50"
          >
            Importar planilha
          </Link>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-medium text-white"
          >
            {showForm ? 'Fechar' : 'Novo'}
          </button>
        </div>
      </div>

      <input
        type="search"
        placeholder="Buscar por nome ou telefone"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full rounded-xl border border-zinc-300 px-3 py-3 text-base lg:max-w-xl lg:px-4"
      />

      <div className={showForm ? 'lg:grid lg:grid-cols-[minmax(300px,380px)_1fr] lg:items-start lg:gap-8' : ''}>
      {showForm ? (
        <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
          <label className="block text-sm">
            Nome completo
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: formatPersonName(e.target.value) }))}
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
              placeholder="(11) 98765-4321"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: formatBrazilPhone(e.target.value) }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            E-mail (opcional)
            <input
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => {
                setForm((f) => ({ ...f, email: e.target.value }))
                if (emailError) setEmailError(null)
              }}
              onBlur={() => setEmailError(emailFieldError(form.email, true))}
              aria-invalid={emailError ? true : undefined}
              className={`mt-1 w-full rounded-xl border px-3 py-2 ${
                emailError ? 'border-red-500' : 'border-zinc-300'
              }`}
            />
            {emailError ? <span className="mt-1 block text-xs text-red-600">{emailError}</span> : null}
          </label>
          <label className="block text-sm">
            Data de nascimento (opcional)
            <input
              type="date"
              value={form.birth_date}
              onChange={(e) => setForm((f) => ({ ...f, birth_date: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
            />
            <span className="mt-1 block text-xs text-zinc-500">Usada na lista de aniversariantes para promoções</span>
          </label>
          <label className="block text-sm">
            Observações
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
            />
          </label>
          <button type="submit" className="w-full rounded-xl bg-zinc-900 py-2.5 text-sm font-medium text-white">
            Salvar cliente
          </button>
        </form>
      ) : null}

      <div className={showForm ? 'mt-4 lg:mt-0' : ''}>
      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 lg:gap-3">
        {clients.map((client) => (
          <li key={client.id}>
            <Link
              to={`/clientes/${client.id}`}
              className="flex h-full items-center justify-between rounded-2xl border border-zinc-200 bg-white px-4 py-4 shadow-sm transition hover:border-violet-200 hover:shadow-md lg:px-5"
            >
              <div>
                <p className="font-medium text-zinc-900">{client.full_name}</p>
                <p className="text-sm text-zinc-600">{client.phone}</p>
              </div>
              <span className="text-zinc-400">→</span>
            </Link>
          </li>
        ))}
      </ul>
      {!loading && clients.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">Nenhum cliente encontrado.</p>
      ) : null}
      {loading || loadingMore ? <ListLoadingSpinner /> : null}
      {hasMore ? (
        <LoadMoreSentinel enabled={!loading && !loadingMore} onLoadMore={loadMore} watch={clients.length} />
      ) : null}
      {!loading && !loadingMore && clients.length > 0 && !hasMore ? (
        <p className="py-3 text-center text-xs text-zinc-500">Fim da lista</p>
      ) : null}
      </div>
      </div>
    </div>
  )
}
