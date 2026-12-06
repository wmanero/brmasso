import { WhatsAppConfirmButton } from './WhatsAppConfirmButton'
import type { Appointment, WhatsAppTemplates } from '../types'

type Props = {
  appointment: Appointment
  loggedInUserId?: number
  therapistWhatsappDisplay?: string | null
  therapistFullName?: string | null
  whatsappTemplates?: WhatsAppTemplates | null
  allowAllTherapists?: boolean
}

export function AppointmentWhatsAppActions({
  appointment,
  loggedInUserId,
  therapistWhatsappDisplay,
  therapistFullName,
  whatsappTemplates,
  allowAllTherapists = false,
}: Props) {
  const active = appointment.status !== 'cancelled' && appointment.status !== 'completed'

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">WhatsApp</p>
      {active ? (
        <>
          <WhatsAppConfirmButton
            appointment={appointment}
            loggedInUserId={loggedInUserId}
            therapistWhatsappDisplay={therapistWhatsappDisplay}
            therapistFullName={therapistFullName}
            whatsappTemplates={whatsappTemplates}
            allowAllTherapists={allowAllTherapists}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          />
          <WhatsAppConfirmButton
            appointment={appointment}
            templateKind="reminder"
            loggedInUserId={loggedInUserId}
            therapistWhatsappDisplay={therapistWhatsappDisplay}
            therapistFullName={therapistFullName}
            whatsappTemplates={whatsappTemplates}
            allowAllTherapists={allowAllTherapists}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
          />
        </>
      ) : appointment.status === 'cancelled' ? (
        <WhatsAppConfirmButton
          appointment={appointment}
          templateKind="cancellation"
          loggedInUserId={loggedInUserId}
          therapistWhatsappDisplay={therapistWhatsappDisplay}
          therapistFullName={therapistFullName}
          whatsappTemplates={whatsappTemplates}
          allowAllTherapists={allowAllTherapists}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50"
        />
      ) : (
        <p className="text-sm text-zinc-500">Atendimento já realizado — mensagens não se aplicam.</p>
      )}
    </div>
  )
}