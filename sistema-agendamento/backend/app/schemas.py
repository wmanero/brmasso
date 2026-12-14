from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models import AppointmentStatus, UserRole
from app.whatsapp_templates import WhatsAppTemplates


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=4, max_length=128)


SupportTicketCategory = Literal["bug", "improvement", "other"]


class SupportTicketCreate(BaseModel):
    category: SupportTicketCategory
    subject: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=10, max_length=4000)
    page_url: str | None = Field(default=None, max_length=500)


class SupportTicketSent(BaseModel):
    ok: bool = True
    message: str = (
        "Seu chamado foi enviado por e-mail para o suporte. "
        "A equipe vai analisar e, se precisar de mais detalhes, responde no seu e-mail cadastrado."
    )


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: UserRole
    calendar_color: str
    whatsapp_phone: str | None = None
    whatsapp_templates: WhatsAppTemplates | None = None


class UserAdminRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: UserRole
    is_active: bool
    calendar_color: str


class UserAdminCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=4, max_length=128)
    role: UserRole = UserRole.therapist
    calendar_color: str = Field(default="#6366f1", min_length=7, max_length=7, pattern=r"^#[0-9A-Fa-f]{6}$")


class UserAdminUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: UserRole | None = None
    is_active: bool | None = None
    calendar_color: str | None = Field(default=None, min_length=7, max_length=7, pattern=r"^#[0-9A-Fa-f]{6}$")
    new_password: str | None = Field(default=None, min_length=4, max_length=128)


class UserProfileUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    calendar_color: str = Field(min_length=7, max_length=7, pattern=r"^#[0-9A-Fa-f]{6}$")
    whatsapp_phone: str | None = Field(default=None, max_length=30)


class ServiceCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=60)
    default_duration_minutes: int = Field(default=60, ge=1)
    is_active: bool = True
    sort_order: int = Field(default=0, ge=0, le=9999)


class ServiceUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=120)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    default_duration_minutes: int | None = Field(default=None, ge=1)
    is_active: bool | None = None
    sort_order: int | None = Field(default=None, ge=0, le=9999)


class ServiceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: str
    default_duration_minutes: int
    is_active: bool
    sort_order: int


class ClientCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=30)
    email: str | None = None
    birth_date: date | None = None
    notes: str | None = None


class ClientUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=8, max_length=30)
    email: str | None = None
    birth_date: date | None = None
    notes: str | None = None


class ClientRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    phone: str
    email: str | None
    birth_date: date | None
    notes: str | None
    created_at: datetime


class ClientImportRowPreview(BaseModel):
    row: int
    full_name: str
    phone: str
    email: str | None = None
    birth_date: date | None = None


class ClientImportIssue(BaseModel):
    row: int
    kind: Literal["error", "skipped"]
    message: str


class ClientImportResult(BaseModel):
    dry_run: bool
    total_rows: int
    ready_to_create: int
    created: int
    skipped: int
    failed: int
    issues: list[ClientImportIssue]
    preview: list[ClientImportRowPreview]


class ClientAnamnesisHintsRead(BaseModel):
    has_anamnesis: bool
    has_contraindications: bool


class AnamnesisCreate(BaseModel):
    summary: str = ""
    pain_points: str = ""
    contraindications: str | None = None

    @model_validator(mode="after")
    def summary_or_notes_required(self):
        if not self.summary.strip() and not self.pain_points.strip():
            raise ValueError("Informe o resumo ou as anotações")
        return self


class AnamnesisRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    summary: str
    pain_points: str
    contraindications: str | None
    submitted_at: datetime
    created_by_user_id: int | None


class AppointmentCreate(BaseModel):
    client_id: int
    therapist_id: int
    service_name: str = Field(min_length=2, max_length=1000)
    starts_at: datetime
    duration_minutes: int = Field(default=60, ge=1, le=9999)
    status: AppointmentStatus = AppointmentStatus.scheduled
    notes: str | None = None
    calendar_color: str | None = Field(default=None, min_length=7, max_length=7, pattern=r"^#[0-9A-Fa-f]{6}$")
    is_courtesy: bool = False
    is_paid: bool = False

    @model_validator(mode="after")
    def courtesy_is_not_charged(self):
        if self.is_courtesy:
            self.is_paid = False
        return self


class AppointmentSeriesCreate(AppointmentCreate):
    weekly_occurrences: int = Field(ge=2, le=26)


class AppointmentSeriesSkip(BaseModel):
    starts_at: datetime
    message: str


class AppointmentSeriesResult(BaseModel):
    created: list["AppointmentRead"]
    skipped: list[AppointmentSeriesSkip]


class AppointmentUpdate(BaseModel):
    client_id: int | None = None
    therapist_id: int | None = None
    service_name: str | None = Field(default=None, min_length=2, max_length=1000)
    starts_at: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=9999)
    status: AppointmentStatus | None = None
    notes: str | None = None
    calendar_color: str | None = Field(default=None, min_length=7, max_length=7, pattern=r"^#[0-9A-Fa-f]{6}$")
    is_courtesy: bool | None = None
    is_paid: bool | None = None


class AppointmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    therapist_id: int
    service_name: str
    starts_at: datetime
    duration_minutes: int
    status: AppointmentStatus
    notes: str | None
    is_courtesy: bool = False
    is_paid: bool = False
    client_name: str | None = None
    client_phone: str | None = None
    therapist_name: str | None = None
    therapist_color: str | None = None
    calendar_color: str | None = None
    client_has_anamnesis: bool = False
    client_has_contraindications: bool = False


AppointmentSeriesResult.model_rebuild()


class MonthSummaryTotals(BaseModel):
    scheduled: int = 0
    confirmed: int = 0
    completed: int = 0
    cancelled: int = 0


class TherapistMonthSummary(BaseModel):
    therapist_id: int
    therapist_name: str
    scheduled: int
    confirmed: int
    completed: int
    cancelled: int
    total: int


class MonthSummary(BaseModel):
    year: int
    month: int
    totals: MonthSummaryTotals
    total_appointments: int
    by_therapist: list[TherapistMonthSummary]
    birthdays_in_month: int


class ReturnListClient(BaseModel):
    client_id: int
    full_name: str
    phone: str
    email: str | None
    last_completed_at: datetime | None
    days_since_last_visit: int | None
    never_completed: bool


class ClientsReturnListResponse(BaseModel):
    months_without_visit: int
    clients: list[ReturnListClient]


class AuditLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None
    user_name: str
    action: str
    summary: str
    created_at: datetime
