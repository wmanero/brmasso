import { useEffect, useId, useMemo, useState } from 'react'
import { normalizeForSearch, phoneDigits } from '../lib/formatters'
import type { Client } from '../types'

type Props = {
  clients: Client[]
  recentClients: Client[]
  value: string
  onChange: (clientId: string) => void
  required?: boolean
  label?: 'form' | 'filter'
}

function matchesQuery(client: Client, q: string, phoneQ: string): boolean {
  if (!q && !phoneQ) return true
  if (q && normalizeForSearch(client.full_name).includes(q)) return true
  if (phoneQ && phoneDigits(client.phone).includes(phoneQ)) return true
  return false
}

export function ClientSearchField({
  clients,
  recentClients,
  value,
  onChange,
  required,
  label = 'form',
}: Props) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = useMemo(
    () => clients.find((c) => String(c.id) === value) ?? null,
    [clients, value],
  )

  useEffect(() => {
    if (value && selected && !open) {
      setQuery(selected.full_name)
    }
  }, [value, selected, open])

  const recentIds = useMemo(() => new Set(recentClients.map((c) => c.id)), [recentClients])
  const q = normalizeForSearch(query.trim())
  const phoneQ = phoneDigits(query)

  const filteredRecent = useMemo(
    () => recentClients.filter((c) => matchesQuery(c, q, phoneQ)),
    [recentClients, q, phoneQ],
  )
  const filteredOthers = useMemo(
    () =>
      clients.filter((c) => !recentIds.has(c.id) && matchesQuery(c, q, phoneQ)),
    [clients, recentIds, q, phoneQ],
  )

  const hasResults = filteredRecent.length > 0 || filteredOthers.length > 0
  const showList = open

  function pick(client: Client) {
    onChange(String(client.id))
    setQuery(client.full_name)
    setOpen(false)
  }

  function renderSection(title: string, items: Client[]) {
    if (items.length === 0) return null
    return (
      <li role="presentation">
        <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
        <ul>
          {items.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={value === String(c.id)}
                className={`w-full px-3 py-2.5 text-left text-sm hover:bg-violet-50 ${
                  value === String(c.id) ? 'bg-violet-100 font-medium text-violet-900' : 'text-zinc-800'
                }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c)}
              >
                <span className="block">{c.full_name}</span>
                <span className="block text-xs text-zinc-500">{c.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      </li>
    )
  }

  return (
    <div className="relative">
      <label className="block">
        <span
          className={
            label === 'filter'
              ? 'mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-500'
              : 'text-sm'
          }
        >
          Cliente
        </span>
        <input
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          required={required && !value}
          placeholder="Digite nome ou telefone"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            onChange('')
            setOpen(true)
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base text-zinc-900 shadow-sm outline-none focus:border-violet-500"
        />
      </label>
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg"
        >
          {!hasResults ? (
            <li className="px-3 py-3 text-sm text-zinc-500">Nenhum cliente encontrado</li>
          ) : (
            <>
              {renderSection('Últimos clientes', filteredRecent)}
              {renderSection(
                filteredRecent.length > 0 ? 'Todos os clientes' : 'Clientes',
                filteredOthers,
              )}
            </>
          )}
        </ul>
      ) : null}
      {required && !value && selected === null ? (
        <p className="mt-1 text-xs text-zinc-500">Selecione um cliente na lista ao digitar.</p>
      ) : null}
    </div>
  )
}