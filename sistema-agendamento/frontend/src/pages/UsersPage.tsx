import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import { emailFieldError, formatPersonName } from '../lib/formatters'
import { isStaffAdmin } from '../lib/roles'
import { userRoleLabel } from '../lib/userRoles'
import type { UserAdmin, UserRole } from '../types'

const ROLES: UserRole[] = ['therapist', 'ti', 'admin']

type CreateForm = {
  full_name: string
  email: string
  password: string
  role: UserRole
  calendar_color: string
}

const defaultCreate: CreateForm = {
  full_name: '',
  email: '',
  password: '',
  role: 'therapist',
  calendar_color: '#7c3aed',
}

export function UsersPage() {
  const { token, user: currentUser } = useAuth()
  const [users, setUsers] = useState<UserAdmin[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState<CreateForm>(defaultCreate)
  const [createEmailError, setCreateEmailError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editPassword, setEditPassword] = useState('')

  async function load() {
    if (!token) return
    const rows = await api.listUsers(token)
    setUsers(rows)
  }

  useEffect(() => {
    if (!token || !isStaffAdmin(currentUser)) return
    setLoading(true)
    load()
      .catch(() => setError('Não foi possível carregar usuários'))
      .finally(() => setLoading(false))
  }, [token, currentUser])

  if (currentUser && !isStaffAdmin(currentUser)) {
    return <Navigate to="/conta" replace />
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError('')
    setMessage('')
    const emailErr = emailFieldError(createForm.email, true)
    setCreateEmailError(emailErr)
    if (emailErr) return
    if (createForm.password.length < 4) {
      setError('Senha inicial deve ter pelo menos 4 caracteres')
      return
    }
    try {
      await api.createUser(token, {
        full_name: createForm.full_name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        role: createForm.role,
        calendar_color: createForm.calendar_color,
      })
      setCreateForm(defaultCreate)
      setShowCreate(false)
      setMessage('Usuário criado')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao criar usuário')
    }
  }

  async function patchUser(id: number, body: Parameters<typeof api.updateUser>[2]) {
    if (!token) return
    setError('')
    setMessage('')
    try {
      await api.updateUser(token, id, body)
      setEditingId(null)
      setEditPassword('')
      setMessage('Usuário atualizado')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar')
    }
  }

  async function toggleActive(row: UserAdmin) {
    await patchUser(row.id, { is_active: !row.is_active })
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 lg:max-w-3xl">
      <div>
        <Link to="/conta" className="text-sm font-medium text-violet-700 hover:text-violet-900">
          ← Minha conta
        </Link>
        <h2 className="mt-2 text-xl font-semibold lg:text-2xl">Usuários do sistema</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          Contas de login. Apenas perfil <strong>Massoterapeuta</strong> entra na lista de profissionais da
          agenda.
        </p>
      </div>

      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setShowCreate((v) => !v)
            setCreateForm(defaultCreate)
            setCreateEmailError(null)
          }}
          className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white"
        >
          {showCreate ? 'Cancelar' : 'Novo usuário'}
        </button>
      </div>

      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <h3 className="font-semibold text-zinc-900">Criar usuário</h3>
          <label className="block text-sm">
            Nome completo
            <input
              required
              minLength={2}
              value={createForm.full_name}
              onChange={(e) => setCreateForm((f) => ({ ...f, full_name: formatPersonName(e.target.value) }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
            />
          </label>
          <label className="block text-sm">
            E-mail
            <input
              type="email"
              required
              value={createForm.email}
              onChange={(e) => {
                setCreateForm((f) => ({ ...f, email: e.target.value }))
                if (createEmailError) setCreateEmailError(null)
              }}
              onBlur={() => setCreateEmailError(emailFieldError(createForm.email, true))}
              className={`mt-1 w-full rounded-xl border px-3 py-3 ${
                createEmailError ? 'border-red-500' : 'border-zinc-300'
              }`}
            />
            {createEmailError ? <span className="mt-1 block text-xs text-red-600">{createEmailError}</span> : null}
          </label>
          <label className="block text-sm">
            Senha inicial
            <input
              type="password"
              required
              minLength={4}
              autoComplete="new-password"
              value={createForm.password}
              onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3"
            />
          </label>
          <label className="block text-sm">
            Perfil
            <select
              value={createForm.role}
              onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value as UserRole }))}
              className="field-select mt-1"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {userRoleLabel(r)}
                </option>
              ))}
            </select>
          </label>
          {createForm.role === 'therapist' ? (
            <label className="block text-sm">
              Cor na agenda
              <input
                type="color"
                value={createForm.calendar_color}
                onChange={(e) => setCreateForm((f) => ({ ...f, calendar_color: e.target.value }))}
                className="mt-1 h-11 w-full max-w-[8rem] cursor-pointer rounded-lg border border-zinc-300"
              />
            </label>
          ) : null}
          <button type="submit" className="w-full rounded-xl bg-violet-700 py-3 font-semibold text-white">
            Criar
          </button>
        </form>
      ) : null}

      {loading ? <p className="text-sm text-zinc-500">Carregando…</p> : null}

      {!loading ? (
        <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white shadow-sm">
          {users.map((row) => {
            const editing = editingId === row.id
            const isSelf = currentUser?.id === row.id
            return (
              <li key={row.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-zinc-900">
                      {row.full_name}
                      {isSelf ? <span className="ml-1 text-sm font-normal text-zinc-500">(você)</span> : null}
                    </p>
                    <p className="text-sm text-zinc-600">{row.email}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                        {userRoleLabel(row.role)}
                      </span>
                      {row.role === 'therapist' ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-600"
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-zinc-300"
                            style={{ backgroundColor: row.calendar_color }}
                          />
                          Cor agenda
                        </span>
                      ) : null}
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          row.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        {row.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!editing ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(row.id)
                          setEditPassword('')
                        }}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium"
                      >
                        Editar
                      </button>
                    ) : null}
                    {!isSelf ? (
                      <button
                        type="button"
                        onClick={() => toggleActive(row)}
                        className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                          row.is_active
                            ? 'border-red-200 text-red-700'
                            : 'border-emerald-200 text-emerald-800'
                        }`}
                      >
                        {row.is_active ? 'Desativar' : 'Reativar'}
                      </button>
                    ) : null}
                  </div>
                </div>

                {editing ? (
                  <form
                    className="mt-4 space-y-3 border-t border-zinc-100 pt-4"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const fd = new FormData(e.currentTarget)
                      const full_name = String(fd.get('full_name') ?? '').trim()
                      const role = fd.get('role') as UserRole
                      const calendar_color = String(fd.get('calendar_color') ?? row.calendar_color)
                      const body: Parameters<typeof api.updateUser>[2] = {
                        full_name,
                        role,
                        ...(role === 'therapist' ? { calendar_color } : {}),
                      }
                      if (editPassword.trim().length >= 4) {
                        body.new_password = editPassword.trim()
                      }
                      void patchUser(row.id, body)
                    }}
                  >
                    <label className="block text-sm">
                      Nome
                      <input
                        name="full_name"
                        required
                        defaultValue={row.full_name}
                        className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                      />
                    </label>
                    <label className="block text-sm">
                      Perfil
                      <select name="role" defaultValue={row.role} className="field-select mt-1">
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {userRoleLabel(r)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {row.role === 'therapist' || editing ? (
                      <label className="block text-sm">
                        Cor na agenda (massoterapeuta)
                        <input
                          name="calendar_color"
                          type="color"
                          defaultValue={row.calendar_color}
                          className="mt-1 h-10 w-full max-w-[8rem] rounded-lg border border-zinc-300"
                        />
                      </label>
                    ) : null}
                    <label className="block text-sm">
                      Nova senha (opcional)
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={editPassword}
                        onChange={(e) => setEditPassword(e.target.value)}
                        placeholder="Deixe em branco para manter"
                        className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white">
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null)
                          setEditPassword('')
                        }}
                        className="rounded-xl border border-zinc-200 px-4 py-2 text-sm"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}