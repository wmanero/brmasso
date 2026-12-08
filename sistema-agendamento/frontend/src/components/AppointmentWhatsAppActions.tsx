import { WhatsAppConfirmButton } from './WhatsAppConfirmButton'
import { canSendAppointmentWhatsApp } from '../lib/whatsapp'
import type { Appointment, WhatsAppTemplates } from '../types'

type Props = {
  appointment: Appointment
  loggedInUserId?: number
  authLoading?: boolean
  therapistWhatsappDisplay?: string | null
  therapistFullName?: string | null
  whatsappTemplates?: WhatsAppTemplates | null
  allowAllTherapists?: boolean
}

function ownsAppointment(appointment: Appointment, loggedInUserId: number | undefined, allowAllTherapists: boolean) {
  if (allowAllTherapists) return true
  if (loggedInUserId == null) return false
  return Number(appointment.therapist_id) === Number(loggedInUserId)
}

export function AppointmentWhatsAppActions({
  appointment,
  loggedInUserId,
  authLoading = false,
  therapistWhatsappDisplay,
  therapistFullName,
  whatsappTemplates,
  allowAllTherapists = false,
}: Props) {
  const active = appointment.status !== 'cancelled' && appointment.status !== 'completed'
  const canUseWhatsApp = ownsAppointment(appointment, loggedInUserId, allowAllTherapists)

  const canCancellation =
    canUseWhatsApp &&
    canSendAppointmentWhatsApp(appointment, loggedInUserId, {
      templateKind: 'cancellation',
      allowAllTherapists,
    })

  const buttonProps = {
    appointment,
    loggedInUserId,
    therapistWhatsappDisplay,
    therapistFullName,
    whatsappTemplates,
    allowAllTherapists,
  }

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">WhatsApp</p>
      {authLoading && loggedInUserId == null ? (
        <p className="text-sm text-zinc-500">Carregando sua sessão…</p>
      ) : !canUseWhatsApp ? (
        <p className="text-sm text-zinc-600">
          O WhatsApp deste atendimento é da profissional{' '}
          <span className="font-medium text-zinc-900">
            {appointment.therapist_name ?? 'responsável'}
          </span>
          . Abra o agendamento logada com a conta dela para enviar a mensagem.
        </p>
      ) : active ? (
        <>
          <WhatsAppConfirmButton
            {...buttonProps}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          />
          <WhatsAppConfirmButton
            {...buttonProps}
            templateKind="reminder"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
          />
        </>
      ) : appointment.status === 'cancelled' ? (
        <>
          {canCancellation ? (
            <WhatsAppConfirmButton
              {...buttonProps}
              templateKind="cancellation"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50"
            />
          ) : (
            <p className="text-sm text-amber-800">
              {!appointment.client_phone?.trim()
                ? 'Cliente sem telefone cadastrado — não dá para avisar no WhatsApp.'
                : 'Telefone inválido para WhatsApp.'}
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-zinc-500">Atendimento já realizado — mensagens não se aplicam.</p>
      )}
    </div>
  )
}