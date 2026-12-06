import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { categoryLabel, SERVICE_CATEGORIES } from '../data/services'
import { api, ApiError } from '../lib/api'
import type { Service } from '../types'

type ServiceForm = {
  title: string
  category: string
  default_duration_minutes: string
  sort_order: string
  is_active: boolean
}

const emptyForm: ServiceForm = {
  title: '',
  category: SERVICE_CATEGORIES[0].id,
  default_duration_minutes: '60',
  sort_order: '0',
  is_active: true,
}

export function ServicesPage() {
  const { token } = useAuth()
  const [services, setServices] = useState<Service[]>([])
  const [showInactive, setShowInactive] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ServiceForm>(emptyForm)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    if (!token) return
    const data = await api.services(token, showInactive)
    setServices(data)
  }

  useEffect(() => {
    load().catch(() => setError('Não foi possível carregar serviços'))
  }, [token, showInactive])

  function resetForm() {
    setForm(emptyForm)
    setEditingId(null)
  }

  function startCreate() {
    resetForm()
    setShowForm(true)
  }

  function startEdit(service: Service) {
    setEditingId(service.id)
    setForm({
      title: service.title,
      category: service.category,
      default_duration_minutes: String(service.default_duration_minutes),
      sort_order: String(service.sort_order),
      is_active: service.is_active,
    })
    setShowForm(true)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setMessage('')
    setError('')
    const payload = {
      title: form.title.trim(),
      category: form.category,
      default_duration_minutes: Number(form.default_duration_minutes),
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
    }
    try {
      if (editingId) {
        await api.updateService(token, editingId, payload)
        setMessage('Serviço atualizado')
      } else {
        await api.createService(token, payload)
        setMessage('Serviço cadastrado')
      }
      resetForm()
      setShowForm(false)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar serviço')
    }
  }

  async function handleDeactivate(service: Service) {
    if (!token) return
    if (!window.confirm(`Desativar "${service.title}"? Não aparecerá em novos agendamentos.`)) return
    setError('')
    try {
      await api.deleteService(token, service.id)
      setMessage('Serviço desativado')
      if (editingId === service.id) {
        resetForm()
        setShowForm(false)
      }
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao desativar')
    }
  }

  async function handleReactivate(service: Service) {
    if (!token) return
    setError('')
    try {
      await api.updateService(token, service.id, { is_active: true })
      setMessage('Serviço reativado')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao reativar')
    }
  }

  const visible = services.sort(
    (a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, 'pt-BR'),
  )

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold lg:text-2xl">Serviços</h2>
          <p className="mt-1 text-sm text-zinc-600 lg:text-base">Lista usada no formulário de agendamento</p>
        </div>
        <button
          type="button"
          onClick={() => (showForm && !editingId ? setShowForm(false) : startCreate())}
          className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-medium text-white"
        >
          {showForm && !editingId ? 'Fechar' : 'Novo serviço'}
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-zinc-700">
        <input
          type="checkbox"
          checked={showInactive}
          onChange={(e) => setShowInactive(e.target.checked)}
          className="h-4 w-4 rounded border-zinc-300"
        />
        Mostrar servicos desativados
      </label>

      {showForm ? (
        <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:max-w-lg lg:p-6">
          <h3 className="font-semibold text-zinc-900">{editingId ? 'Editar serviço' : 'Novo serviço'}</h3>
          <label className="block text-sm">
            Nome do serviço
            <input
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Categoria
            <select
              required
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="field-select mt-1"
            >
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Duração padrão (min)
            <input
              type="number"
              min={1}
              step={1}
              required
              value={form.default_duration_minutes}
              onChange={(e) => setForm((f) => ({ ...f, default_duration_minutes: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Ordem na lista
            <input
              type="number"
              min={0}
              max={9999}
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
            />
          </label>
          {editingId ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="h-4 w-4 rounded border-zinc-300"
              />
              Ativo no agendamento
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" className="rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white">
              {editingId ? 'Salvar alterações' : 'Cadastrar'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm()
                setShowForm(false)
              }}
              className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((service) => (
          <li
            key={service.id}
            className={`rounded-2xl border bg-white p-4 shadow-sm ${
              service.is_active ? 'border-zinc-200' : 'border-zinc-100 opacity-70'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-zinc-900">{service.title}</p>
                <p className="text-sm text-zinc-600">{categoryLabel(service.category)}</p>
                <p className="mt-1 text-sm text-zinc-500">{service.default_duration_minutes} min</p>
              </div>
              {!service.is_active ? (
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Inativo</span>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startEdit(service)}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium"
              >
                Editar
              </button>
              {service.is_active ? (
                <button
                  type="button"
                  onClick={() => handleDeactivate(service)}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700"
                >
                  Desativar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleReactivate(service)}
                  className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-medium text-emerald-800"
                >
                  Reativar
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
