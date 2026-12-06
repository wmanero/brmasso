import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import {
  currentMonthYearValue,
  formatBirthdayDayMonth,
  monthFromMonthYear,
  monthLabel,
  turningAge,
} from '../lib/birthday'
import type { Client } from '../types'

export function BirthdaysPage() {
  const { token } = useAuth()
  const [monthYear, setMonthYear] = useState(currentMonthYearValue)
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const month = useMemo(() => monthFromMonthYear(monthYear), [monthYear])
  const referenceYear = useMemo(() => Number(monthYear.split('-')[0]) || new Date().getFullYear(), [monthYear])

  useEffect(() => {
    if (!token) return
    setLoading(true)
    setError('')
    api
      .clientBirthdays(token, month)
      .then(setClients)
      .catch(() => setError('Não foi possível carregar aniversariantes'))
      .finally(() => setLoading(false))
  }, [token, month])

  return (
    <div className="space-y-5 lg:space-y-6">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Aniversariantes</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          Clientes com data de nascimento cadastrada — ideal para promoções e contato de adesão
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:max-w-md">
        <label className="block text-sm font-medium text-zinc-800">
          Mês
          <input
            type="month"
            value={monthYear}
            onChange={(e) => setMonthYear(e.target.value)}
            className="mt-2.5 block w-full rounded-xl border border-zinc-300 px-3 py-2.5"
          />
        </label>
        <p className="mt-4 text-sm text-zinc-600">
          {loading ? (
            'Carregando aniversariantes…'
          ) : clients.length === 0 ? (
            <>
              Nenhum aniversariante em{' '}
              <span className="font-medium text-zinc-800">{monthLabel(month)}</span>.
            </>
          ) : (
            <>
              <span className="font-medium text-zinc-900">{clients.length}</span>{' '}
              {clients.length === 1 ? 'aniversariante em' : 'aniversariantes em'}{' '}
              <span className="font-medium text-zinc-800">{monthLabel(month)}</span>.
            </>
          )}
        </p>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {!loading && !error && clients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
          Cadastre a data de nascimento ao incluir ou editar clientes para aparecerem aqui.
        </div>
      ) : null}

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {clients.map((client) => {
          const bday = client.birth_date!
          const age = turningAge(bday, referenceYear)
          return (
            <li key={client.id}>
              <Link
                to={`/clientes/${client.id}`}
                className="flex h-full items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-violet-200 hover:shadow-md"
              >
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-violet-100 text-violet-900">
                  <span className="text-lg font-bold leading-none">{formatBirthdayDayMonth(bday).split('/')[0]}</span>
                  <span className="text-[10px] font-semibold uppercase">
                    {monthLabel(Number(bday.split('-')[1]) || month).slice(0, 3)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium leading-snug text-zinc-900">{client.full_name}</p>
                  <p className="text-sm text-zinc-600">{client.phone}</p>
                  {age !== null ? (
                    <p className="text-xs text-violet-800">Completa {age} anos em {referenceYear}</p>
                  ) : (
                    <p className="text-xs text-zinc-500">Aniversário em {formatBirthdayDayMonth(bday)}</p>
                  )}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
