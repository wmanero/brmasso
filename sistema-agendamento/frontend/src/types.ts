export type WhatsAppTemplateKind = 'confirmation' | 'reminder' | 'cancellation'

export type WhatsAppTemplates = {
  confirmation: string
  reminder: string
  cancellation: string
}

export type UserRole = 'therapist' | 'ti' | 'admin'

export type UserAdmin = {
  id: number
  full_name: string
  email: string
  role: UserRole
  is_active: boolean
  calendar_color: string
}

export type User = {
  id: number
  full_name: string
  email: string
  role: UserRole
  calendar_color: string
  whatsapp_phone: string | null
  whatsapp_templates?: WhatsAppTemplates | null
}

export type Service = {
  id: number
  title: string
  category: string
  default_duration_minutes: number
  is_active: boolean
  sort_order: number
}

export type Client = {
  id: number
  full_name: string
  phone: string
  email: string | null
  birth_date: string | null
  notes: string | null
  created_at: string
}

export type ClientPage = {
  items: Client[]
  has_more: boolean
}

export type AppointmentPage = {
  items: Appointment[]
  has_more: boolean
}

export type ClientImportIssue = {
  row: number
  kind: 'error' | 'skipped'
  message: string
}

export type ClientImportRowPreview = {
  row: number
  full_name: string
  phone: string
  email: string | null
  birth_date: string | null
}

export type ClientImportResult = {
  dry_run: boolean
  total_rows: number
  ready_to_create: number
  created: number
  skipped: number
  failed: number
  issues: ClientImportIssue[]
  preview: ClientImportRowPreview[]
}

export type ClientAnamnesisHints = {
  has_anamnesis: boolean
  has_contraindications: boolean
}

export type Anamnesis = {
  id: number
  client_id: number
  summary: string
  pain_points: string
  contraindications: string | null
  submitted_at: string
  created_by_user_id: number | null
}

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled'

export type Appointment = {
  id: number
  client_id: number
  therapist_id: number
  service_name: string
  starts_at: string
  duration_minutes: number
  status: AppointmentStatus
  notes: string | null
  is_courtesy?: boolean
  is_paid?: boolean
  client_name?: string | null
  client_phone?: string | null
  therapist_name?: string | null
  therapist_color?: string | null
  calendar_color?: string | null
  client_has_anamnesis?: boolean
  client_has_contraindications?: boolean
}

export type AppointmentSeriesSkip = {
  starts_at: string
  message: string
}

export type AppointmentSeriesResult = {
  created: Appointment[]
  skipped: AppointmentSeriesSkip[]
}

export type MonthSummaryTotals = {
  scheduled: number
  confirmed: number
  completed: number
  cancelled: number
}

export type TherapistMonthSummary = {
  therapist_id: number
  therapist_name: string
  scheduled: number
  confirmed: number
  completed: number
  cancelled: number
  total: number
}

export type MonthSummary = {
  year: number
  month: number
  totals: MonthSummaryTotals
  total_appointments: number
  by_therapist: TherapistMonthSummary[]
  birthdays_in_month: number
}

export type ReturnListClient = {
  client_id: number
  full_name: string
  phone: string
  email: string | null
  last_completed_at: string | null
  days_since_last_visit: number | null
  never_completed: boolean
}

export type ClientsReturnListResponse = {
  months_without_visit: number
  clients: ReturnListClient[]
}

export type AuditLogEntry = {
  id: number
  user_id: number | null
  user_name: string
  action: string
  summary: string
  created_at: string
}
