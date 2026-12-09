import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { ReminderCountBadge } from './ReminderCountBadge'
import {
  NavIconAccount,
  NavIconBirthdays,
  NavIconCalendar,
  NavIconClients,
  NavIconReports,
  NavIconSupport,
  NavIconUsers,
} from './NavIcons'

type LinkItem = {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  badgeCount?: number
}

type Props = {
  open: boolean
  onClose: () => void
  showAdminUsers: boolean
  reminderCount?: number
}

function MoreNavLink({ to, label, icon, end, badgeCount, onNavigate }: LinkItem & { onNavigate: () => void }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
          isActive ? 'bg-violet-100 text-violet-900' : 'text-zinc-700 active:bg-zinc-100'
        }`
      }
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 [&_svg]:h-5 [&_svg]:w-5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
        <span className="truncate">{label}</span>
        {badgeCount != null ? <ReminderCountBadge count={badgeCount} /> : null}
      </span>
    </NavLink>
  )
}

export function MobileNavMoreSheet({ open, onClose, showAdminUsers, reminderCount = 0 }: Props) {
  const [present, setPresent] = useState(open)
  const [closing, setClosing] = useState(false)
  const closeFinishedRef = useRef(false)

  useLayoutEffect(() => {
    if (open) {
      closeFinishedRef.current = false
      setPresent(true)
      setClosing(false)
      return
    }
    if (present && !closing) setClosing(true)
  }, [open, present, closing])

  if (!present) return null

  const close = () => onClose()
  const anim = closing ? 'out' : 'in'

  const finishClose = () => {
    if (!closing || closeFinishedRef.current) return
    closeFinishedRef.current = true
    setPresent(false)
    setClosing(false)
  }

  return (
    <div
      className="mobile-more-root mobile-more-root--active fixed inset-0 z-50 flex items-end justify-center px-3 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <button
        type="button"
        className={`mobile-more-backdrop mobile-more-backdrop--${anim} absolute inset-0 cursor-default`}
        aria-label="Fechar menu"
        onClick={close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-more-menu-title"
        className={`mobile-more-panel mobile-more-panel--${anim} relative z-10 flex max-h-[min(85dvh,calc(100dvh-5rem))] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl`}
        onAnimationEnd={(e) => {
          if (e.currentTarget === e.target && closing) finishClose()
        }}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4">
          <h2 id="mobile-more-menu-title" className="text-lg font-semibold text-zinc-900">
            Mais opções
          </h2>
          <button
            type="button"
            onClick={close}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-semibold text-zinc-800 active:bg-zinc-100"
          >
            Fechar
          </button>
        </div>
        <nav className="flex flex-col gap-1 overflow-y-auto p-3">
          <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Agenda</p>
          <MoreNavLink
            to="/lembretes"
            label="Lembretes (hoje / amanhã)"
            icon={<NavIconCalendar className="h-5 w-5" />}
            badgeCount={reminderCount}
            onNavigate={close}
          />
          <p className="mt-2 px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Clientes</p>
          <MoreNavLink
            to="/clientes/importar"
            label="Importar planilha"
            icon={<NavIconClients className="h-5 w-5" />}
            onNavigate={close}
          />
          <MoreNavLink
            to="/aniversariantes"
            label="Aniversariantes"
            icon={<NavIconBirthdays className="h-5 w-5" />}
            onNavigate={close}
          />
          <p className="mt-2 px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Sistema</p>
          <MoreNavLink
            to="/relatorios"
            label="Relatórios"
            icon={<NavIconReports className="h-5 w-5" />}
            onNavigate={close}
          />
          <MoreNavLink
            to="/conta"
            label="Minha conta"
            icon={<NavIconAccount className="h-5 w-5" />}
            onNavigate={close}
          />
          <MoreNavLink
            to="/suporte"
            label="Suporte (bugs e melhorias)"
            icon={<NavIconSupport className="h-5 w-5" />}
            onNavigate={close}
          />
          {showAdminUsers ? (
            <MoreNavLink
              to="/usuarios"
              label="Usuários do sistema"
              icon={<NavIconUsers className="h-5 w-5" />}
              onNavigate={close}
            />
          ) : null}
        </nav>
      </div>
    </div>
  )
}