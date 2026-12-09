import { CourtesyBadge } from './CourtesyField'

type FieldProps = {
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export function PaymentField({ checked, disabled = false, onChange }: FieldProps) {
  return (
    <label
      className={`flex items-center gap-2 text-sm ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
      title={disabled ? 'Cortesia não tem cobrança' : undefined}
    >
      <input
        type="checkbox"
        checked={disabled ? false : checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-zinc-300 accent-violet-700 disabled:cursor-not-allowed"
      />
      <span className="font-medium text-zinc-900">Pago</span>
    </label>
  )
}

export function PaymentBadge({ paid, compact = false }: { paid: boolean; compact?: boolean }) {
  const box = compact ? 'h-5 w-5' : 'h-6 w-6'
  const icon = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'
  if (paid) {
    return (
      <span
        title="Pago"
        className={`inline-flex ${box} shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-800`}
        aria-label="Pago"
      >
        <MoneyIcon className={icon} />
      </span>
    )
  }
  return (
    <span
      title="Ainda não pago"
      className={`inline-flex ${box} shrink-0 items-center justify-center rounded-md bg-rose-100 text-rose-800`}
      aria-label="Ainda não pago"
    >
      <MoneyIcon crossed className={icon} />
    </span>
  )
}

export function AppointmentBillingBadge({
  appointment,
  compact = false,
}: {
  appointment: { is_courtesy?: boolean; is_paid?: boolean }
  compact?: boolean
}) {
  if (appointment.is_courtesy) return <CourtesyBadge compact={compact} />
  return <PaymentBadge paid={Boolean(appointment.is_paid)} compact={compact} />
}

function MoneyIcon({ className, crossed = false }: { className?: string; crossed?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.25" />
      {crossed ? <path strokeLinecap="round" d="M5 19L19 5" /> : null}
    </svg>
  )
}
