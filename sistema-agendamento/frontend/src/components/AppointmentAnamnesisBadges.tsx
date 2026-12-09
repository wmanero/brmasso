import type { Appointment } from '../types'

type Props = {
  appointment: Pick<Appointment, 'client_has_anamnesis' | 'client_has_contraindications'>
  className?: string
  compact?: boolean
}

export function AppointmentAnamnesisBadges({ appointment, className = '', compact = false }: Props) {
  const { client_has_anamnesis, client_has_contraindications } = appointment
  if (!client_has_anamnesis && !client_has_contraindications) return null

  const box = compact ? 'h-5 w-5' : 'h-6 w-6'
  const icon = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'

  return (
    <span className={`inline-flex shrink-0 flex-nowrap items-center gap-1 ${className}`}>
      {client_has_anamnesis ? (
        <span
          title="Cliente com anamnese cadastrada"
          className={`inline-flex ${box} items-center justify-center rounded-md bg-violet-100 text-violet-800`}
          aria-label="Anamnese cadastrada"
        >
          <AnamnesisIcon className={icon} />
        </span>
      ) : null}
      {client_has_contraindications ? (
        <span
          title="Última anamnese com contraindicações"
          className={`inline-flex ${box} items-center justify-center rounded-md bg-amber-100 text-amber-900`}
          aria-label="Contraindicações na anamnese"
        >
          <AlertIcon className={icon} />
        </span>
      ) : null}
    </span>
  )
}

function AnamnesisIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  )
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
      />
    </svg>
  )
}