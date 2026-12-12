import { handleUnauthorizedResponse } from './authSession'
import type {
  Anamnesis,
  Appointment,
  AppointmentPage,
  AppointmentSeriesResult,
  AuditLogEntry,
  Client,
  ClientAnamnesisHints,
  ClientPage,
  ClientImportResult,
  ClientsReturnListResponse,
  MonthSummary,
  Service,
  User,
  UserAdmin,
  WhatsAppTemplates,
} from '../types'

const API_PREFIX = import.meta.env.VITE_API_PREFIX ?? '/api/v1'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function downloadAuthenticatedFile(token: string, path: string, fallbackFilename: string) {
  const response = await fetch(`${API_PREFIX}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    if (response.status === 401) handleUnauthorizedResponse()
    throw new ApiError(response.status, 'Não foi possível baixar o arquivo')
  }
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = disposition.match(/filename="?([^";]+)"?/)
  const filename = match?.[1] ?? fallbackFilename
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_PREFIX}${path}`, { ...init, headers })
  if (!response.ok) {
    let detail = 'Erro na requisição'
    try {
      const data = (await response.json()) as { detail?: string }
      if (typeof data.detail === 'string') detail = data.detail
    } catch {
      /* ignore */
    }
    if (response.status === 401 && token) handleUnauthorizedResponse()
    throw new ApiError(response.status, detail)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const api = {
  login(email: string, password: string) {
    return request<{ access_token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },
  me(token: string) {
    return request<User>('/auth/me', {}, token)
  },
  updateProfile(token: string, payload: Pick<User, 'full_name' | 'calendar_color' | 'whatsapp_phone'>) {
    return request<User>('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }, token)
  },
  updateWhatsappTemplates(token: string, payload: WhatsAppTemplates) {
    return request<WhatsAppTemplates>(
      '/auth/me/whatsapp-templates',
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
    )
  },
  therapists(token: string) {
    return request<User[]>('/therapists', {}, token)
  },
  listUsers(token: string) {
    return request<UserAdmin[]>('/users', {}, token)
  },
  createUser(
    token: string,
    payload: {
      full_name: string
      email: string
      password: string
      role: User['role']
      calendar_color: string
    },
  ) {
    return request<UserAdmin>('/users', { method: 'POST', body: JSON.stringify(payload) }, token)
  },
  updateUser(
    token: string,
    userId: number,
    payload: {
      full_name?: string
      role?: User['role']
      is_active?: boolean
      calendar_color?: string
      new_password?: string
    },
  ) {
    return request<UserAdmin>(`/users/${userId}`, { method: 'PATCH', body: JSON.stringify(payload) }, token)
  },
  services(token: string, includeInactive = false) {
    const qs = includeInactive ? '?include_inactive=true' : ''
    return request<Service[]>(`/services${qs}`, {}, token)
  },
  createService(
    token: string,
    payload: Pick<Service, 'title' | 'category' | 'default_duration_minutes' | 'is_active' | 'sort_order'>,
  ) {
    return request<Service>('/services', { method: 'POST', body: JSON.stringify(payload) }, token)
  },
  updateService(token: string, id: number, payload: Partial<Omit<Service, 'id'>>) {
    return request<Service>(`/services/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token)
  },
  deleteService(token: string, id: number) {
    return request<void>(`/services/${id}`, { method: 'DELETE' }, token)
  },
  clients(token: string) {
    return request<Client[]>('/clients', {}, token)
  },
  clientPage(token: string, params?: { q?: string; limit?: number; offset?: number }) {
    const search = new URLSearchParams()
    if (params?.q) search.set('q', params.q)
    if (params?.limit) search.set('limit', String(params.limit))
    if (params?.offset) search.set('offset', String(params.offset))
    const qs = search.toString()
    return request<ClientPage>(`/clients/page${qs ? `?${qs}` : ''}`, {}, token)
  },
  recentClients(token: string, limit = 8) {
    return request<Client[]>(`/clients/recent?limit=${limit}`, {}, token)
  },
  createClient(token: string, payload: Omit<Client, 'id' | 'created_at'>) {
    return request<Client>('/clients', { method: 'POST', body: JSON.stringify(payload) }, token)
  },
  async downloadClientImportTemplate(token: string) {
    await downloadAuthenticatedFile(token, '/clients/import/template', 'modelo-importacao-clientes.csv')
  },
  async downloadClientsExport(token: string) {
    await downloadAuthenticatedFile(token, '/clients/export', `clientes-${new Date().toISOString().slice(0, 10)}.csv`)
  },
  async importClients(token: string, file: File, dryRun: boolean) {
    const form = new FormData()
    form.append('file', file)
    const response = await fetch(`${API_PREFIX}/clients/import?dry_run=${dryRun ? 'true' : 'false'}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    })
    if (!response.ok) {
      let detail = 'Erro na importação'
      try {
        const data = (await response.json()) as { detail?: string }
        if (typeof data.detail === 'string') detail = data.detail
      } catch {
        /* ignore */
      }
      if (response.status === 401) handleUnauthorizedResponse()
      throw new ApiError(response.status, detail)
    }
    return (await response.json()) as ClientImportResult
  },
  updateClient(token: string, id: number, payload: Partial<Omit<Client, 'id' | 'created_at'>>) {
    return request<Client>(`/clients/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token)
  },
  deleteClient(token: string, id: number) {
    return request<void>(`/clients/${id}`, { method: 'DELETE' }, token)
  },
  clientBirthdays(token: string, month: number) {
    return request<Client[]>(`/clients/birthdays?month=${month}`, {}, token)
  },
  client(token: string, id: number) {
    return request<Client>(`/clients/${id}`, {}, token)
  },
  clientAnamnesisHints(token: string, clientId: number) {
    return request<ClientAnamnesisHints>(`/clients/${clientId}/anamnesis-hints`, {}, token)
  },
  anamneses(token: string, clientId: number) {
    return request<Anamnesis[]>(`/clients/${clientId}/anamneses`, {}, token)
  },
  createAnamnesis(
    token: string,
    clientId: number,
    payload: Pick<Anamnesis, 'summary' | 'pain_points' | 'contraindications'>,
  ) {
    return request<Anamnesis>(
      `/clients/${clientId}/anamneses`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    )
  },
  appointments(
    token: string,
    params?: { from?: string; to?: string; therapist_id?: number; client_id?: number },
  ) {
    const search = new URLSearchParams()
    if (params?.from) search.set('from', params.from)
    if (params?.to) search.set('to', params.to)
    if (params?.therapist_id) search.set('therapist_id', String(params.therapist_id))
    if (params?.client_id) search.set('client_id', String(params.client_id))
    const qs = search.toString()
    return request<Appointment[]>(`/appointments${qs ? `?${qs}` : ''}`, {}, token)
  },
  appointmentHistory(
    token: string,
    params: { client_id: number; therapist_id?: number; limit?: number; before?: string; before_id?: number },
  ) {
    const search = new URLSearchParams()
    search.set('client_id', String(params.client_id))
    if (params.therapist_id) search.set('therapist_id', String(params.therapist_id))
    if (params.limit) search.set('limit', String(params.limit))
    if (params.before) search.set('before', params.before)
    if (params.before_id) search.set('before_id', String(params.before_id))
    return request<AppointmentPage>(`/appointments/history?${search.toString()}`, {}, token)
  },
  createAppointment(
    token: string,
    payload: Omit<Appointment, 'id' | 'client_name' | 'client_phone' | 'therapist_name' | 'therapist_color'>,
  ) {
    return request<Appointment>('/appointments', { method: 'POST', body: JSON.stringify(payload) }, token)
  },
  createAppointmentSeries(
    token: string,
    payload: Omit<Appointment, 'id' | 'client_name' | 'client_phone' | 'therapist_name' | 'therapist_color'> & {
      weekly_occurrences: number
    },
  ) {
    return request<AppointmentSeriesResult>(
      '/appointments/series',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    )
  },
  appointment(token: string, id: number) {
    return request<Appointment>(`/appointments/${id}`, {}, token)
  },
  updateAppointment(token: string, id: number, payload: Partial<Appointment>) {
    return request<Appointment>(`/appointments/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token)
  },
  deleteAppointment(token: string, id: number) {
    return request<void>(`/appointments/${id}`, { method: 'DELETE' }, token)
  },
  changePassword(token: string, current_password: string, new_password: string) {
    return request<void>(
      '/auth/change-password',
      { method: 'POST', body: JSON.stringify({ current_password, new_password }) },
      token,
    )
  },
  monthSummary(token: string, year: number, month: number) {
    return request<MonthSummary>(`/reports/month-summary?year=${year}&month=${month}`, {}, token)
  },
  async downloadAppointmentsExport(
    token: string,
    params: { year: number; month: number; therapist_id?: number; status?: Appointment['status'] },
  ) {
    const q = new URLSearchParams({
      year: String(params.year),
      month: String(params.month),
    })
    if (params.therapist_id != null) q.set('therapist_id', String(params.therapist_id))
    if (params.status) q.set('status', params.status)
    const fallback = `agendamentos-${params.year}-${String(params.month).padStart(2, '0')}.csv`
    await downloadAuthenticatedFile(token, `/reports/appointments-export?${q.toString()}`, fallback)
  },
  clientsReturnList(token: string, monthsWithoutVisit: number) {
    return request<ClientsReturnListResponse>(
      `/reports/clients-return?months_without_visit=${monthsWithoutVisit}`,
      {},
      token,
    )
  },
  auditLogs(
    token: string,
    params: {
      limit?: number
      offset?: number
      action_prefix?: string
      from_date?: string
      to_date?: string
    } = {},
  ) {
    const q = new URLSearchParams()
    q.set('limit', String(params.limit ?? 50))
    if (params.offset != null && params.offset > 0) q.set('offset', String(params.offset))
    if (params.action_prefix) q.set('action_prefix', params.action_prefix)
    if (params.from_date) q.set('from_date', params.from_date)
    if (params.to_date) q.set('to_date', params.to_date)
    return request<AuditLogEntry[]>(`/audit-logs?${q.toString()}`, {}, token)
  },
  sendSupportTicket(
    token: string,
    payload: {
      category: 'bug' | 'improvement' | 'other'
      subject: string
      message: string
      page_url?: string | null
    },
  ) {
    return request<{ ok: boolean; message: string }>(
      '/support/tickets',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    )
  },
}
