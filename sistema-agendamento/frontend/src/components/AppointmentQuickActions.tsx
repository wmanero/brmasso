import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import type { Appointment, AppointmentStatus } from '../types'

type Props = {
  appointment: Appointment
  onUpdated: (appt: Appointment) => void
}

const btnBase =
  'w-full rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap disabled:opacity-50'
const btnSecondary = `${btnBase} border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50`
const btnPrimary = `${btnBase} bg-emerald-700 text-white hover:bg-emerald-800`
const btnDanger = `${btnBase} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`

export function AppointmentQuickActions({ appointment, onUpdated }: Props) {
  const { token } = useAuth()
  const [busy, setBusy] = useState(false)

  if (appointment.status === 'cancelled' || appointment.status === 'completed') {
    return null
  }

  async function patchStatus(status: AppointmentStatus) {
    if (!token || busy) return
    setBusy(true)
    try {
      const updated = await api.updateAppointment(token, appointment.id, { status })
      onUpdated(updated)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erro ao atualizar'
      window.alert(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="space-y-2 border-t border-zinc-100 px-3 pb-3 pt-2.5"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {appointment.status === 'scheduled' ? (
        <button type="button" disabled={busy} className={btnSecondary} onClick={() => patchStatus('confirmed')}>
          Confirmar
        </button>
      ) : null}
      <button type="button" disabled={busy} className={btnPrimary} onClick={() => patchStatus('completed')}>
        Realizado
      </button>
      <button type="button" disabled={busy} className={btnDanger} onClick={() => patchStatus('cancelled')}>
        Cancelar
      </button>
    </div>
  )
}