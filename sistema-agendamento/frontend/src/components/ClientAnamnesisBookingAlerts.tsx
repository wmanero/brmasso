import { Link } from 'react-router-dom'
import type { ClientAnamnesisHints } from '../types'

type Props = {
  clientId: number
  hints: ClientAnamnesisHints | null
  loading?: boolean
}

export function ClientAnamnesisBookingAlerts({ clientId, hints, loading }: Props) {
  if (loading) {
    return (
      <p className="text-sm text-zinc-500" role="status">
        Verificando ficha de anamnese…
      </p>
    )
  }
  if (!hints) return null

  const showMissing = !hints.has_anamnesis
  const showContra = hints.has_contraindications
  if (!showMissing && !showContra) return null

  return (
    <div className="space-y-2" role="status">
      {showMissing ? (
        <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5 text-sm text-violet-950">
          <p className="font-medium">Cliente sem anamnese cadastrada</p>
          <p className="mt-0.5 text-violet-900/90">
            Você pode agendar mesmo assim.{' '}
            <Link to={`/clientes/${clientId}`} className="font-medium underline hover:text-violet-950">
              Abrir ficha e cadastrar anamnese
            </Link>
          </p>
        </div>
      ) : null}
      {showContra ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-950">
          <p className="font-semibold">Atenção: contraindicações na última ficha</p>
          <p className="mt-0.5">
            Revise a anamnese antes do atendimento.{' '}
            <Link to={`/clientes/${clientId}`} className="font-medium underline hover:text-amber-950">
              Ver ficha
            </Link>
          </p>
        </div>
      ) : null}
    </div>
  )
}