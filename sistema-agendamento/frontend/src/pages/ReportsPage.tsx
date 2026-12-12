import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ListLoadingSpinner, LoadMoreSentinel } from '../components/ListLoadingSpinner'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import { formatDateTime } from '../lib/datetime'
import { reportMonthAppointmentsHref } from '../lib/reportAppointments'
import type { AuditLogEntry, ClientsReturnListResponse, MonthSummary } from '../types'

type Tab = 'month' | 'return' | 'audit'

type AuditCategoryFilter = 'all' | 'appointments' | 'clients' | 'reports'

const AUDIT_PAGE_SIZE = 50

const AUDIT_CATEGORY_PREFIX: Record<Exclude<AuditCategoryFilter, 'all'>, string> = {
  appointments: 'appointments.',
  clients: 'clients.',
  reports: 'reports.',
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function defaultMonthValue(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

function parseMonthValue(value: string): { year: number; month: number } {
  const [y, m] = value.split('-').map(Number)
  return { year: y, month: m }
}

const tabBtn = (active: boolean) =>
  `rounded-xl px-3 py-2 text-sm font-medium ${
    active ? 'bg-violet-100 text-violet-900 ring-1 ring-violet-300' : 'border border-zinc-200 bg-white text-zinc-700'
  }`

export function ReportsPage() {
  const { token } = useAuth()
  const [tab, setTab] = useState<Tab>('month')
  const [monthValue, setMonthValue] = useState(defaultMonthValue)
  const [monthsAway, setMonthsAway] = useState(3)
  const [summary, setSummary] = useState<MonthSummary | null>(null)
  const [returnList, setReturnList] = useState<ClientsReturnListResponse | null>(null)
  const [audit, setAudit] = useState<AuditLogEntry[]>([])
  const [auditCategory, setAuditCategory] = useState<AuditCategoryFilter>('all')
  const [auditFrom, setAuditFrom] = useState('')
  const [auditTo, setAuditTo] = useState('')
  const [auditHasMore, setAuditHasMore] = useState(false)
  const [auditLoadingMore, setAuditLoadingMore] = useState(false)
  const [auditListRoot, setAuditListRoot] = useState<HTMLElement | null>(null)
  const auditLoadingMoreRef = useRef(false)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  const { year, month } = useMemo(() => parseMonthValue(monthValue), [monthValue])
  const monthLabel = `${MONTH_NAMES[month - 1] ?? month} de ${year}`

  const loadMonth = useCallback(() => {
    if (!token) return
    setLoading(true)
    setError('')
    api
      .monthSummary(token, year, month)
      .then(setSummary)
      .catch(() => setError('Não foi possível carregar o resumo do mês'))
      .finally(() => setLoading(false))
  }, [token, year, month])

  const loadReturn = useCallback(() => {
    if (!token) return
    setLoading(true)
    setError('')
    api
      .clientsReturnList(token, monthsAway)
      .then(setReturnList)
      .catch(() => setError('Não foi possível carregar a lista de retorno'))
      .finally(() => setLoading(false))
  }, [token, monthsAway])

  const auditQueryParams = useMemo(
    () => ({
      limit: AUDIT_PAGE_SIZE,
      action_prefix: auditCategory === 'all' ? undefined : AUDIT_CATEGORY_PREFIX[auditCategory],
      from_date: auditFrom.trim() || undefined,
      to_date: auditTo.trim() || undefined,
    }),
    [auditCategory, auditFrom, auditTo],
  )

  const loadAudit = useCallback(() => {
    if (!token) return
    setLoading(true)
    setError('')
    api
      .auditLogs(token, { ...auditQueryParams, offset: 0 })
      .then((rows) => {
        setAudit(rows)
        setAuditHasMore(rows.length === AUDIT_PAGE_SIZE)
      })
      .catch(() => setError('Não foi possível carregar o histórico'))
      .finally(() => setLoading(false))
  }, [token, auditQueryParams])

  const loadMoreAudit = useCallback(() => {
    if (!token || auditLoadingMoreRef.current || !auditHasMore) return
    auditLoadingMoreRef.current = true
    setAuditLoadingMore(true)
    setError('')
    api
      .auditLogs(token, { ...auditQueryParams, offset: audit.length })
      .then((rows) => {
        setAudit((prev) => [...prev, ...rows])
        setAuditHasMore(rows.length === AUDIT_PAGE_SIZE)
      })
      .catch(() => setError('Não foi possível carregar mais registros'))
      .finally(() => {
        auditLoadingMoreRef.current = false
        setAuditLoadingMore(false)
      })
  }, [token, auditQueryParams, audit.length, auditHasMore])

  useEffect(() => {
    if (tab === 'month') loadMonth()
    else if (tab === 'return') loadReturn()
    else loadAudit()
  }, [tab, loadMonth, loadReturn, loadAudit])

  async function handleMonthExport() {
    if (!token || exporting) return
    setExporting(true)
    setError('')
    try {
      await api.downloadAppointmentsExport(token, { year, month })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível exportar agendamentos')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5 lg:max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Relatórios</h2>
        <p className="mt-1 text-sm text-zinc-600">Resumo mensal, clientes para retorno e registro de ações.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={tabBtn(tab === 'month')} onClick={() => setTab('month')}>
          Resumo do mês
        </button>
        <button type="button" className={tabBtn(tab === 'return')} onClick={() => setTab('return')}>
          Lista de retorno
        </button>
        <button type="button" className={tabBtn(tab === 'audit')} onClick={() => setTab('audit')}>
          Auditoria
        </button>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading && tab !== 'audit' ? <p className="text-sm text-zinc-500">Carregando…</p> : null}

      {tab === 'month' && !loading ? (
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block text-sm font-medium text-zinc-800">
              <span className="block leading-snug">Mês de referência</span>
              <input
                type="month"
                value={monthValue}
                onChange={(e) => setMonthValue(e.target.value)}
                className="mt-3 rounded-xl border border-zinc-300 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={() => handleMonthExport()}
              disabled={exporting}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
            >
              {exporting ? 'Exportando…' : 'Exportar mês (CSV)'}
            </button>
          </div>

          {summary ? (
            <>
              <h3 className="text-lg font-semibold text-zinc-900">{monthLabel}</h3>
              <p className="text-sm text-zinc-600">
                Agendamentos com data neste mês: <strong>{summary.total_appointments}</strong> · Aniversariantes
                cadastrados no mês: <strong>{summary.birthdays_in_month}</strong>
              </p>

              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Agendados" value={summary.totals.scheduled} />
                <Stat label="Confirmados" value={summary.totals.confirmed} />
                <Stat label="Realizados" value={summary.totals.completed} tone="green" />
                <Stat label="Cancelados" value={summary.totals.cancelled} tone="red" />
              </dl>

              {summary.by_therapist.length > 0 ? (
                <div>
                  <h4 className="text-sm font-semibold text-zinc-800">Por profissional</h4>
                  <p className="mt-1 text-xs text-zinc-500">
                    Os números de total, realizados e cancelados abrem a lista filtrada.
                  </p>
                  <div className="mt-2 overflow-x-auto rounded-xl border border-zinc-200">
                    <table className="min-w-full text-left text-sm">
                      <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                        <tr>
                          <th className="px-3 py-2">Profissional</th>
                          <th className="px-3 py-2">Total</th>
                          <th className="px-3 py-2">Realiz.</th>
                          <th className="px-3 py-2">Cancel.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {summary.by_therapist.map((row) => (
                          <tr key={row.therapist_id}>
                            <td className="px-3 py-2 font-medium">{row.therapist_name}</td>
                            <td className="px-3 py-2">
                              <ReportCountLink
                                to={reportMonthAppointmentsHref(year, month, row.therapist_id, 'all')}
                              >
                                {row.total}
                              </ReportCountLink>
                            </td>
                            <td className="px-3 py-2">
                              <ReportCountLink
                                to={reportMonthAppointmentsHref(year, month, row.therapist_id, 'completed')}
                                tone="green"
                              >
                                {row.completed}
                              </ReportCountLink>
                            </td>
                            <td className="px-3 py-2">
                              <ReportCountLink
                                to={reportMonthAppointmentsHref(year, month, row.therapist_id, 'cancelled')}
                                tone="red"
                              >
                                {row.cancelled}
                              </ReportCountLink>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}

      {tab === 'return' && !loading ? (
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
          <label className="block text-sm font-medium text-zinc-800">
            <span className="block leading-snug">Sem atendimento realizado ha pelo menos</span>
            <select
              value={monthsAway}
              onChange={(e) => setMonthsAway(Number(e.target.value))}
              className="field-select mt-3 max-w-xs"
            >
              {[1, 2, 3, 4, 6, 12].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'mês' : 'meses'}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-zinc-600">
            Clientes sem visita realizada no período e sem agendamento futuro (agendado/confirmado). Quem nunca teve
            sessão realizada também aparece.
          </p>

          {returnList && returnList.clients.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center text-sm text-zinc-600">
              Nenhum cliente neste critério.
            </p>
          ) : null}

          {returnList && returnList.clients.length > 0 ? (
            <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
              {returnList.clients.map((c) => (
                <li key={c.client_id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                  <div>
                    <Link to={`/clientes/${c.client_id}`} className="font-medium text-violet-800 hover:underline">
                      {c.full_name}
                    </Link>
                    <p className="text-sm text-zinc-600">{c.phone}</p>
                    <p className="text-xs text-zinc-500">
                      {c.never_completed
                        ? 'Nunca teve atendimento realizado'
                        : c.last_completed_at
                          ? `Último realizado: ${formatDateTime(c.last_completed_at)}`
                          : ''}
                      {c.days_since_last_visit != null && !c.never_completed
                        ? ` (${c.days_since_last_visit} dias)`
                        : ''}
                    </p>
                  </div>
                  <Link
                    to={`/novo-agendamento?client_id=${c.client_id}`}
                    className="shrink-0 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-900"
                  >
                    Agendar
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {tab === 'audit' ? (
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
          <p className="text-sm text-zinc-600">
            Registro das ações mais relevantes (agendamentos, importação/exportação de clientes e relatórios em CSV). O
            servidor mantém cerca de <strong>12 meses</strong> de histórico; entradas mais antigas são removidas
            automaticamente.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block text-sm font-medium text-zinc-800">
              <span className="block leading-snug">Tipo</span>
              <select
                value={auditCategory}
                onChange={(e) => setAuditCategory(e.target.value as AuditCategoryFilter)}
                className="field-select mt-2 min-w-[10rem]"
              >
                <option value="all">Todos</option>
                <option value="appointments">Agendamentos</option>
                <option value="clients">Clientes</option>
                <option value="reports">Relatórios</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-zinc-800">
              <span className="block leading-snug">De</span>
              <input
                type="date"
                value={auditFrom}
                onChange={(e) => setAuditFrom(e.target.value)}
                className="mt-2 rounded-xl border border-zinc-300 px-3 py-2"
              />
            </label>
            <label className="block text-sm font-medium text-zinc-800">
              <span className="block leading-snug">Até</span>
              <input
                type="date"
                value={auditTo}
                onChange={(e) => setAuditTo(e.target.value)}
                className="mt-2 rounded-xl border border-zinc-300 px-3 py-2"
              />
            </label>
          </div>
          {loading ? <ListLoadingSpinner /> : null}
          {!loading && audit.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhum registro neste filtro.</p>
          ) : null}
          {!loading && audit.length > 0 ? (
            <ul ref={setAuditListRoot} className="max-h-[32rem] space-y-2 overflow-y-auto">
              {audit.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium text-zinc-900">{entry.user_name}</span>
                    <time className="text-xs text-zinc-500">{formatDateTime(entry.created_at)}</time>
                  </div>
                  <p className="mt-1 text-zinc-700">{entry.summary}</p>
                </li>
              ))}
              <li>
                {auditLoadingMore ? <ListLoadingSpinner /> : null}
                {auditHasMore ? (
                  <LoadMoreSentinel
                    enabled={!auditLoadingMore && auditListRoot !== null}
                    onLoadMore={loadMoreAudit}
                    watch={audit.length}
                    root={auditListRoot}
                  />
                ) : (
                  <p className="py-3 text-center text-xs text-zinc-500">Fim da lista para este filtro.</p>
                )}
              </li>
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}

function ReportCountLink({
  to,
  children,
  tone,
}: {
  to: string
  children: number
  tone?: 'green' | 'red'
}) {
  const styles =
    tone === 'green'
      ? 'text-emerald-900 decoration-emerald-600 hover:bg-emerald-50 hover:ring-emerald-200'
      : tone === 'red'
        ? 'text-red-800 decoration-red-500 hover:bg-red-50 hover:ring-red-200'
        : 'text-violet-900 decoration-violet-600 hover:bg-violet-50 hover:ring-violet-200'

  return (
    <Link
      to={to}
      title="Ver lista de agendamentos"
      className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 py-1 font-semibold tabular-nums underline decoration-2 underline-offset-[3px] ring-1 ring-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${styles}`}
    >
      {children}
    </Link>
  )
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'green' | 'red'
}) {
  const color = tone === 'green' ? 'text-emerald-800' : tone === 'red' ? 'text-red-700' : 'text-zinc-900'
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className={`text-xl font-semibold ${color}`}>{value}</dd>
    </div>
  )
}