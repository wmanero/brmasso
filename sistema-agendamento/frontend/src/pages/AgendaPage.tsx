import { Link } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppointmentAnamnesisBadges } from '../components/AppointmentAnamnesisBadges'
import { ClientSearchField } from '../components/ClientSearchField'
import { ListLoadingSpinner, LoadMoreSentinel } from '../components/ListLoadingSpinner'
import { CourtesyBadge } from '../components/CourtesyField'
import { AppointmentBillingBadge, PaymentBadge } from '../components/PaymentField'
import { AppointmentDetailSheet } from '../components/AppointmentDetailSheet'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { statusBadgeClass, statusLabel } from '../lib/appointmentStatus'
import { addDays, formatDayLabel, formatTime, parseApiDateTime, startOfWeek, toApiRangeBoundary } from '../lib/datetime'
import { LIST_PAGE_SIZE } from '../lib/listPaging'
import { isClinicalProfessional } from '../lib/roles'
import type { Appointment, User } from '../types'

type AgendaViewMode = 'week' | 'day'

function startOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString()
}

function isCurrentWeekStart(weekStart: Date): boolean {
  return startOfWeek(new Date()).toDateString() === weekStart.toDateString()
}

const agendaNavBtnClass = (active: boolean) =>
  `whitespace-nowrap rounded-xl border px-3 py-2.5 text-center text-sm font-medium shadow-sm ${
    active ? 'border-violet-300 bg-violet-100 text-violet-900' : 'border-zinc-200 bg-white text-zinc-800'
  }`

export function AgendaPage() {
  const { token, user } = useAuth()
  const [viewMode, setViewMode] = useState<AgendaViewMode>('week')
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [focusDate, setFocusDate] = useState(() => startOfDay(new Date()))
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [therapists, setTherapists] = useState<User[]>([])
  const [filterTherapistId, setFilterTherapistId] = useState<number | 'all'>('all')
  const [filterClientId, setFilterClientId] = useState('')
  const [historyHasMore, setHistoryHasMore] = useState(false)
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false)
  const historyLoadingMoreRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Appointment | null>(null)

  const range = useMemo(() => {
    if (viewMode === 'day') {
      const from = startOfDay(focusDate)
      const to = new Date(from)
      to.setHours(23, 59, 59, 999)
      return { from: toApiRangeBoundary(from), to: toApiRangeBoundary(to) }
    }
    const from = weekStart
    const to = addDays(weekStart, 7)
    to.setHours(23, 59, 59, 999)
    return { from: toApiRangeBoundary(from), to: toApiRangeBoundary(to) }
  }, [viewMode, weekStart, focusDate])

  const filteringByClient = filterClientId !== ''

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setLoading(true)
    setError('')
    if (filteringByClient) setAppointments([])
    const therapistId = filterTherapistId === 'all' ? undefined : filterTherapistId
    const request = filteringByClient
      ? api.appointmentHistory(token, {
          client_id: Number(filterClientId),
          therapist_id: therapistId,
          limit: LIST_PAGE_SIZE,
        })
      : api.appointments(token, { from: range.from, to: range.to, therapist_id: therapistId })
    request
      .then((result) => {
        if (cancelled) return
        if ('items' in result) {
          setAppointments(result.items)
          setHistoryHasMore(result.has_more)
          return
        }
        setAppointments(result)
        setHistoryHasMore(false)
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar a agenda')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [
    token,
    filterClientId,
    filteringByClient,
    filterTherapistId,
    filteringByClient ? '' : range.from,
    filteringByClient ? '' : range.to,
  ])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    api.therapists(token).then((th) => {
      if (!cancelled) setTherapists(th)
    })
    return () => {
      cancelled = true
    }
  }, [token])

  const days = useMemo(() => {
    if (filteringByClient) {
      const unique = new Map<string, Date>()
      for (const appt of appointments) {
        const day = startOfDay(parseApiDateTime(appt.starts_at))
        unique.set(day.toDateString(), day)
      }
      return [...unique.values()].sort((a, b) => b.getTime() - a.getTime())
    }
    if (viewMode === 'day') return [startOfDay(focusDate)]
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  }, [filteringByClient, appointments, viewMode, weekStart, focusDate])

  const showingToday = viewMode === 'day' && isSameCalendarDay(focusDate, new Date())
  const showingCurrentWeek = viewMode === 'week' && isCurrentWeekStart(weekStart)

  function goPreviousWeek() {
    if (viewMode === 'day') {
      setFocusDate((d) => addDays(d, -7))
      return
    }
    setWeekStart((d) => addDays(d, -7))
  }

  function goNextWeek() {
    if (viewMode === 'day') {
      setFocusDate((d) => addDays(d, 7))
      return
    }
    setWeekStart((d) => addDays(d, 7))
  }

  function goToday() {
    setFocusDate(startOfDay(new Date()))
    setViewMode('day')
  }

  function goCurrentWeek() {
    setWeekStart(startOfWeek(new Date()))
    setViewMode('week')
  }

  function openDayView(day: Date) {
    setFocusDate(startOfDay(day))
    setViewMode('day')
  }

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const day of days) {
      map.set(day.toDateString(), [])
    }
    for (const appt of appointments) {
      const key = parseApiDateTime(appt.starts_at).toDateString()
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(appt)
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    }
    return map
  }, [appointments, days])

  const loadOlderAppointments = useCallback(() => {
    if (!token || !filteringByClient || !historyHasMore || loading || historyLoadingMoreRef.current) return
    const oldest = appointments[appointments.length - 1]
    if (!oldest) return
    historyLoadingMoreRef.current = true
    setHistoryLoadingMore(true)
    const therapistId = filterTherapistId === 'all' ? undefined : filterTherapistId
    api
      .appointmentHistory(token, {
        client_id: Number(filterClientId),
        therapist_id: therapistId,
        limit: LIST_PAGE_SIZE,
        before: oldest.starts_at,
        before_id: oldest.id,
      })
      .then((page) => {
        setAppointments((prev) => {
          const seen = new Set(prev.map((item) => item.id))
          return [...prev, ...page.items.filter((item) => !seen.has(item.id))]
        })
        setHistoryHasMore(page.has_more)
      })
      .catch(() => setError('Não foi possível carregar a agenda'))
      .finally(() => {
        historyLoadingMoreRef.current = false
        setHistoryLoadingMore(false)
      })
  }, [
    token,
    filteringByClient,
    historyHasMore,
    loading,
    appointments,
    filterTherapistId,
    filterClientId,
  ])

  function handleUpdated(appt: Appointment) {
    setAppointments((list) => list.map((item) => (item.id === appt.id ? appt : item)))
    setSelected((current) => (current?.id === appt.id ? appt : current))
  }

  function handleDeleted(appointmentId: number) {
    setAppointments((list) => list.filter((item) => item.id !== appointmentId))
    setSelected(null)
  }

  return (
    <div className="space-y-5 lg:space-y-6">
      {selected ? (
        <AppointmentDetailSheet
          appointment={selected}
          onClose={() => setSelected(null)}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      ) : null}
      <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <h2 className="text-xl font-semibold text-zinc-900 lg:text-2xl">Agenda compartilhada</h2>
          <p className="mt-1 text-sm text-zinc-600 lg:text-base">
            {filteringByClient
              ? 'Todos os agendamentos do cliente'
              : viewMode === 'day'
                ? 'Agendamentos do dia selecionado'
                : 'Horários de toda a equipe'}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              to="/novo-agendamento"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800"
            >
              <span aria-hidden className="text-lg leading-none">
                +
              </span>
              Novo agendamento
            </Link>
            <Link
              to="/lembretes"
              className="inline-flex items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-medium text-violet-900 hover:bg-violet-100"
            >
              Lembretes (hoje e amanhã)
            </Link>
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 lg:flex lg:w-auto lg:shrink-0 lg:flex-nowrap lg:justify-end lg:gap-2">
          <button type="button" className={agendaNavBtnClass(showingToday)} onClick={goToday}>
            Hoje
          </button>
          <button type="button" className={agendaNavBtnClass(showingCurrentWeek)} onClick={goCurrentWeek}>
            <span className="lg:hidden">Semana</span>
            <span className="hidden lg:inline">Semana atual</span>
          </button>
          <button type="button" className={agendaNavBtnClass(false)} onClick={goPreviousWeek}>
            <span className="lg:hidden">← Anterior</span>
            <span className="hidden lg:inline">← Semana anterior</span>
          </button>
          <button type="button" className={agendaNavBtnClass(false)} onClick={goNextWeek}>
            <span className="lg:hidden">Próxima →</span>
            <span className="hidden lg:inline">Próxima semana →</span>
          </button>
        </div>
      </div>
        <div className="flex flex-col gap-y-1.5 text-xs text-zinc-500">
          <div className="flex flex-wrap items-center gap-x-3">
            <span className="inline-flex items-center gap-1.5">
              <AppointmentAnamnesisBadges
                appointment={{ client_has_anamnesis: true, client_has_contraindications: false }}
              />
              Anamnese
            </span>
            <span className="inline-flex items-center gap-1.5">
              <AppointmentAnamnesisBadges
                appointment={{ client_has_anamnesis: false, client_has_contraindications: true }}
              />
              Contraindicação (última ficha)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CourtesyBadge />
              Cortesia, sem cobrança
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3">
            <span className="inline-flex items-center gap-1.5">
              <PaymentBadge paid={false} />
              Ainda não pago
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PaymentBadge paid />
              Pago
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 lg:gap-3">
          <button
            type="button"
            onClick={() => setFilterTherapistId('all')}
            className={`rounded-full px-3 py-1.5 text-sm ${
              filterTherapistId === 'all' ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-200'
            }`}
          >
            Todas
          </button>
          {therapists.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTherapistId(t.id)}
              className={`rounded-full px-3 py-1.5 text-sm border ${
                filterTherapistId === t.id ? 'text-white border-transparent' : 'bg-white border-zinc-200'
              }`}
              style={filterTherapistId === t.id ? { backgroundColor: t.calendar_color } : undefined}
            >
              {t.full_name.split(' ')[0]}
            </button>
          ))}
          {user && isClinicalProfessional(user) ? (
            <button
              type="button"
              onClick={() => setFilterTherapistId(user.id)}
              className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-sm text-violet-800"
            >
              Só minha
            </button>
          ) : null}
        </div>
        <div className="flex w-full items-end gap-2 sm:ml-auto sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-72">
            <ClientSearchField
              key={filterClientId || 'none'}
              label="filter"
              value={filterClientId}
              onChange={(clientId) => {
                if (clientId) setFilterClientId(clientId)
              }}
            />
          </div>
          {filteringByClient ? (
            <button
              type="button"
              onClick={() => setFilterClientId('')}
              className="shrink-0 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 shadow-sm hover:bg-zinc-50"
            >
              Limpar cliente
            </button>
          ) : null}
        </div>
      </div>
      {filteringByClient ? (
        <p className="text-sm text-zinc-600">
          Lista completa deste cliente, em qualquer data. A semana selecionada não limita esta busca.
        </p>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading && !filteringByClient ? <ListLoadingSpinner /> : null}

      {filteringByClient && !loading && appointments.length === 0 ? (
        <p className="text-sm text-zinc-500">
          {filterTherapistId === 'all'
            ? 'Nenhum agendamento para este cliente.'
            : 'Nenhum agendamento deste cliente com o profissional selecionado.'}
        </p>
      ) : null}

      <div
        className={`grid gap-3 lg:gap-4 ${
          filteringByClient
            ? 'grid-cols-1 lg:max-w-3xl'
            : viewMode === 'day'
              ? 'grid-cols-1 lg:max-w-xl'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 lg:items-start'
        }`}
      >
        {days.map((day) => {
          const items = byDay.get(day.toDateString()) ?? []
          const compactCards = viewMode === 'week' && !filteringByClient
          return (
            <section
              key={day.toISOString()}
              className={`flex min-w-0 flex-col rounded-2xl border border-zinc-200 bg-white shadow-sm ${
                compactCards ? 'px-1.5 py-2' : 'p-3 lg:p-3.5'
              }`}
            >
              {viewMode === 'week' && !filteringByClient ? (
                <button
                  type="button"
                  onClick={() => openDayView(day)}
                  title="Ver agenda deste dia"
                  className="w-full border-b border-zinc-100 pb-2 text-left text-sm font-semibold capitalize text-zinc-800 transition hover:text-violet-800 lg:text-base"
                >
                  {formatDayLabel(day)}
                </button>
              ) : (
                <h3 className="border-b border-zinc-100 pb-2 text-sm font-semibold capitalize text-zinc-800 lg:text-base">
                  {formatDayLabel(day)}
                </h3>
              )}
              {items.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-400">Sem agendamentos</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {items.map((appt) => (
                    <li
                      key={appt.id}
                      className={`rounded-xl border border-zinc-100 bg-zinc-50 ${
                        appt.status === 'cancelled' ? 'opacity-60' : ''
                      }`}
                      style={{
                        borderLeftWidth: 4,
                        borderLeftColor: appt.calendar_color ?? appt.therapist_color ?? '#6366f1',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(appt)}
                        aria-label={`Abrir detalhes: ${appt.client_name}, ${formatTime(appt.starts_at)}`}
                        className={`group w-full min-w-0 text-left transition hover:bg-white active:bg-white ${
                          compactCards ? 'px-1.5 py-2' : 'p-3 lg:p-3.5'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="font-medium text-zinc-900">{formatTime(appt.starts_at)}</p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium leading-tight ${statusBadgeClass(appt.status)}`}
                            >
                              {statusLabel(appt.status)}
                            </span>
                          </div>
                          <span
                            className="shrink-0 text-zinc-400 transition group-hover:text-violet-600"
                            aria-hidden
                          >
                            ›
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-nowrap items-center gap-0.5">
                          <AppointmentBillingBadge appointment={appt} compact={compactCards} />
                          <AppointmentAnamnesisBadges appointment={appt} compact={compactCards} />
                        </div>
                        <p className="mt-1.5 text-sm font-medium leading-snug text-zinc-800">{appt.client_name}</p>
                        <p className="mt-0.5 break-words text-sm leading-snug text-zinc-600">{appt.service_name}</p>
                        <p className="mt-0.5 break-words text-xs leading-snug text-zinc-500">{appt.therapist_name}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
      {filteringByClient && (loading || historyLoadingMore) ? <ListLoadingSpinner /> : null}
      {filteringByClient && historyHasMore ? (
        <LoadMoreSentinel
          enabled={!loading && !historyLoadingMore}
          onLoadMore={loadOlderAppointments}
          watch={appointments.length}
        />
      ) : null}
      {filteringByClient && !loading && !historyLoadingMore && appointments.length > 0 && !historyHasMore ? (
        <p className="py-3 text-center text-xs text-zinc-500">Fim da lista</p>
      ) : null}
    </div>
  )
}
