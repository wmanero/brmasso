import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { LIST_PAGE_SIZE } from '../lib/listPaging'
import type { Client } from '../types'
import { ListLoadingSpinner, LoadMoreSentinel } from './ListLoadingSpinner'

type Props = {
  value: string
  onChange: (clientId: string) => void
  required?: boolean
  label?: 'form' | 'filter'
  menu?: 'overlay' | 'inline'
}

export function ClientSearchField({ value, onChange, required, label = 'form', menu = 'overlay' }: Props) {
  const { token } = useAuth()
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Client | null>(null)
  const [recentClients, setRecentClients] = useState<Client[]>([])
  const [results, setResults] = useState<Client[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [searching, setSearching] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [menuRoot, setMenuRoot] = useState<HTMLElement | null>(null)
  const loadingMoreRef = useRef(false)
  const searchGeneration = useRef(0)

  const trimmed = query.trim()
  const searchingText = trimmed.length > 0

  useEffect(() => {
    if (!token) return
    let cancelled = false
    api.recentClients(token).then((list) => {
      if (!cancelled) setRecentClients(list)
    })
    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (!token || !value) {
      setSelected(null)
      return
    }
    const known =
      recentClients.find((client) => String(client.id) === value) ??
      results.find((client) => String(client.id) === value)
    if (known) {
      setSelected(known)
      return
    }
    let cancelled = false
    api.client(token, Number(value)).then((client) => {
      if (!cancelled) setSelected(client)
    })
    return () => {
      cancelled = true
    }
  }, [token, value, recentClients, results])

  useEffect(() => {
    if (value && selected && !open) setQuery(selected.full_name)
  }, [value, selected, open])

  useEffect(() => {
    if (!token || !open || !searchingText) return
    const generation = searchGeneration.current + 1
    searchGeneration.current = generation
    setResults([])
    setHasMore(false)
    setSearching(true)
    let cancelled = false
    const handle = window.setTimeout(() => {
      api
        .clientPage(token, { q: trimmed, limit: LIST_PAGE_SIZE, offset: 0 })
        .then((page) => {
          if (cancelled || generation !== searchGeneration.current) return
          setResults(page.items)
          setHasMore(page.has_more)
        })
        .finally(() => {
          if (!cancelled && generation === searchGeneration.current) setSearching(false)
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [token, open, searchingText, trimmed])

  function loadMore() {
    if (!token || !searchingText || !hasMore || searching || loadingMoreRef.current) return
    const generation = searchGeneration.current
    loadingMoreRef.current = true
    setLoadingMore(true)
    api
      .clientPage(token, { q: trimmed, limit: LIST_PAGE_SIZE, offset: results.length })
      .then((page) => {
        if (generation !== searchGeneration.current) return
        setResults((prev) => {
          const seen = new Set(prev.map((client) => client.id))
          return [...prev, ...page.items.filter((client) => !seen.has(client.id))]
        })
        setHasMore(page.has_more)
      })
      .finally(() => {
        loadingMoreRef.current = false
        setLoadingMore(false)
      })
  }

  function pick(client: Client) {
    onChange(String(client.id))
    setSelected(client)
    setQuery(client.full_name)
    setOpen(false)
  }

  function renderOption(client: Client) {
    return (
      <li key={client.id}>
        <button
          type="button"
          role="option"
          aria-selected={value === String(client.id)}
          className={`w-full px-3 py-2.5 text-left text-sm hover:bg-violet-50 ${
            value === String(client.id) ? 'bg-violet-100 font-medium text-violet-900' : 'text-zinc-800'
          }`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => pick(client)}
        >
          <span className="block">{client.full_name}</span>
          <span className="block text-xs text-zinc-500">{client.phone}</span>
        </button>
      </li>
    )
  }

  const showList = open
  const visibleResults = searchingText ? results : recentClients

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
          ref={setMenuRoot}
          role="listbox"
          className={`z-30 max-h-64 w-full overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg ${
            menu === 'inline' ? 'mt-1' : 'absolute mt-1'
          }`}
        >
          {!searchingText && recentClients.length === 0 ? (
            <li className="px-3 py-3 text-sm text-zinc-500">Digite nome ou telefone para buscar.</li>
          ) : null}
          {!searchingText && recentClients.length > 0 ? (
            <li role="presentation">
              <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Últimos clientes
              </p>
              <ul>{recentClients.map(renderOption)}</ul>
            </li>
          ) : null}
          {searchingText && !searching && results.length === 0 ? (
            <li className="px-3 py-3 text-sm text-zinc-500">Nenhum cliente encontrado</li>
          ) : null}
          {searchingText && results.length > 0 ? (
            <li role="presentation">
              <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">Clientes</p>
              <ul>{results.map(renderOption)}</ul>
            </li>
          ) : null}
          {searching || loadingMore ? (
            <li>
              <ListLoadingSpinner />
            </li>
          ) : null}
          {searchingText && hasMore ? (
            <li>
              <LoadMoreSentinel
                enabled={open && !searching && !loadingMore && menuRoot !== null}
                onLoadMore={loadMore}
                watch={visibleResults.length}
                root={menuRoot}
              />
            </li>
          ) : null}
        </ul>
      ) : null}
      {required && !value && selected === null ? (
        <p className="mt-1 text-xs text-zinc-500">Selecione um cliente na lista ao digitar.</p>
      ) : null}
    </div>
  )
}
