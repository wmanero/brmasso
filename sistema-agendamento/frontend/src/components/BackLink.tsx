import { Link } from 'react-router-dom'

type Props = {
  to: string
  /** Destino claro para o usuario (ex.: "Clientes", "Agenda") */
  destination: string
  className?: string
}

function ChevronLeftIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

export function BackLink({ to, destination, className = '' }: Props) {
  return (
    <Link
      to={to}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-3.5 text-base font-semibold text-white shadow-sm active:bg-violet-800 ${className}`}
    >
      <ChevronLeftIcon />
      Voltar para {destination}
    </Link>
  )
}
