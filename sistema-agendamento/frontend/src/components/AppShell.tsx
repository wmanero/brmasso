import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BackLink } from './BackLink'
import { EspacoBrandLogo } from './EspacoBrandLogo'
import { MobileBottomNav } from './MobileBottomNav'
import { MobileNavMoreSheet } from './MobileNavMoreSheet'
import {
  NavIconAccount,
  NavIconAddAppointment,
  NavIconBirthdays,
  NavIconReports,
  NavIconCalendar,
  NavIconClients,
  NavIconMore,
  NavIconServices,
  NavIconSupport,
  NavIconUsers,
} from './NavIcons'
import { ReminderCountBadge } from './ReminderCountBadge'
import { useReminderCount } from '../hooks/useReminderCount'
import { useAuth } from '../context/AuthContext'
import { isStaffAdmin } from '../lib/roles'

function mobileBackTarget(pathname: string): { to: string; destination: string } | null {
  if (pathname === '/clientes/importar') return { to: '/clientes', destination: 'Clientes' }
  if (/^\/clientes\/[^/]+/.test(pathname)) return { to: '/clientes', destination: 'Clientes' }
  if (pathname === '/aniversariantes') return { to: '/clientes', destination: 'Clientes' }
  if (pathname === '/novo-agendamento') return { to: '/', destination: 'Agenda' }
  if (pathname === '/lembretes') return { to: '/', destination: 'Agenda' }
  if (pathname === '/relatorios/agendamentos') return { to: '/relatorios', destination: 'Relatórios' }
  if (pathname === '/relatorios') return { to: '/conta', destination: 'Conta' }
  if (pathname === '/usuarios') return { to: '/conta', destination: 'Conta' }
  if (pathname === '/suporte') return { to: '/conta', destination: 'Conta' }
  return null
}

const desktopNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive ? 'bg-violet-100 text-violet-900' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
  }`

const desktopSubNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 rounded-lg py-2 pl-10 pr-3 text-sm font-medium transition-colors ${
    isActive ? 'bg-violet-50 text-violet-900' : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800'
  }`

/** Destaque no submenu da Agenda: barra à esquerda + texto violeta (sem bloco sólido). */
const desktopAgendaHighlightSubNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 border-l-[3px] py-2 pl-10 pr-3 text-sm font-semibold transition-colors ${
    isActive
      ? 'border-violet-600 bg-violet-50 text-violet-900'
      : 'border-violet-400 text-violet-800 hover:border-violet-600 hover:bg-violet-50/80'
  }`

function isAgendaSectionPath(pathname: string): boolean {
  return pathname === '/' || pathname === '/lembretes' || pathname === '/novo-agendamento'
}

function isMobileMoreSectionPath(pathname: string): boolean {
  return (
    pathname === '/lembretes' ||
    pathname === '/aniversariantes' ||
    pathname.startsWith('/relatorios') ||
    pathname === '/conta' ||
    pathname === '/suporte' ||
    pathname === '/usuarios' ||
    pathname === '/clientes/importar'
  )
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const mobileBack = mobileBackTarget(pathname)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const moreNavActive = isMobileMoreSectionPath(pathname)
  const reminderCount = useReminderCount()

  return (
    <div className="min-h-dvh bg-zinc-100 lg:flex">
      {/* Sidebar — desktop */}
      <aside className="hidden lg:flex lg:w-56 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-200 lg:bg-white xl:w-60">
        <div className="border-b border-zinc-200 px-4 py-3.5">
          <p className="text-xs font-medium uppercase tracking-wide text-violet-700">Agenda interna</p>
          <EspacoBrandLogo variant="compact" size="md" className="mt-2" />
          {user ? (
            <p className="mt-2 text-sm text-zinc-600">
              Logada como <span className="font-medium text-zinc-800">{user.full_name}</span>
              {isStaffAdmin(user) ? (
                <span className="ml-1.5 rounded-md bg-zinc-200 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-zinc-700">
                  TI
                </span>
              ) : null}
            </p>
          ) : null}
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 p-3">
          <div className="flex flex-col gap-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                desktopNavClass({ isActive: isActive || isAgendaSectionPath(pathname) })
              }
            >
              <NavIconCalendar className="h-5 w-5 shrink-0" />
              Agenda
            </NavLink>
            <NavLink to="/novo-agendamento" className={desktopAgendaHighlightSubNavClass}>
              Novo agendamento
            </NavLink>
            <NavLink to="/lembretes" className={desktopSubNavClass}>
              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <span className="truncate">Lembretes (hoje / amanhã)</span>
                <ReminderCountBadge count={reminderCount} />
              </span>
            </NavLink>
          </div>
          <div className="flex flex-col gap-0.5">
            <NavLink
              to="/clientes"
              end
              className={({ isActive }) =>
                desktopNavClass({
                  isActive:
                    isActive || (pathname.startsWith('/clientes/') && pathname !== '/clientes/importar'),
                })
              }
            >
              <NavIconClients className="h-5 w-5 shrink-0" />
              Clientes
            </NavLink>
            <NavLink to="/clientes/importar" className={desktopSubNavClass}>
              Importar planilha
            </NavLink>
          </div>
          <NavLink to="/aniversariantes" className={desktopNavClass}>
            <NavIconBirthdays className="h-5 w-5 shrink-0" />
            Aniversariantes
          </NavLink>
          <NavLink to="/servicos" className={desktopNavClass}>
            <NavIconServices className="h-5 w-5 shrink-0" />
            Serviços
          </NavLink>
          <NavLink to="/relatorios" className={desktopNavClass}>
            <NavIconReports className="h-5 w-5 shrink-0" />
            Relatórios
          </NavLink>
          <NavLink to="/conta" className={desktopNavClass}>
            <NavIconAccount className="h-5 w-5 shrink-0" />
            Minha conta
          </NavLink>
          <NavLink to="/suporte" className={desktopSubNavClass}>
            <NavIconSupport className="h-4 w-4 shrink-0 opacity-80" />
            Suporte
          </NavLink>
          {user && isStaffAdmin(user) ? (
            <NavLink to="/usuarios" className={desktopSubNavClass}>
              <NavIconUsers className="h-4 w-4 shrink-0 opacity-80" />
              Usuários do sistema
            </NavLink>
          ) : null}
        </nav>

        <div className="border-t border-zinc-200 p-3">
          <button
            type="button"
            onClick={logout}
            className="w-full rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Sair
          </button>
        </div>
      </aside>

      {/* Conteúdo + header mobile */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex w-full items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-zinc-500">Agenda interna</p>
              <EspacoBrandLogo variant="compact" size="sm" className="mt-1" />
            </div>
            <button
              type="button"
              onClick={logout}
              className="shrink-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 shadow-sm"
            >
              Sair
            </button>
          </div>
          {user ? (
            <p className="mt-2 text-sm text-zinc-600">
              Logada como <span className="font-medium">{user.full_name}</span>
              {isStaffAdmin(user) ? (
                <span className="ml-1.5 rounded-md bg-zinc-200 px-1.5 py-0.5 text-xs font-semibold uppercase text-zinc-700">
                  TI
                </span>
              ) : null}
            </p>
          ) : null}
        </header>

        <main className="flex-1 px-4 py-4 pb-28 lg:px-4 lg:py-6 lg:pb-8 xl:px-5">
          <div className="w-full lg:max-w-none">
            {mobileBack ? (
              <div className="mb-4 lg:hidden">
                <BackLink to={mobileBack.to} destination={mobileBack.destination} />
              </div>
            ) : null}
            <Outlet />
          </div>
        </main>

        <MobileBottomNav
          items={[
            {
              kind: 'link',
              key: 'agenda',
              to: '/',
              label: 'Agenda',
              end: true,
              icon: <NavIconCalendar className="h-6 w-6" />,
            },
            {
              kind: 'link',
              key: 'novo',
              to: '/novo-agendamento',
              label: 'Novo',
              accent: true,
              icon: <NavIconAddAppointment className="h-7 w-7 stroke-[2.25]" />,
            },
            {
              kind: 'link',
              key: 'clientes',
              to: '/clientes',
              label: 'Clientes',
              icon: <NavIconClients className="h-6 w-6" />,
            },
            {
              kind: 'link',
              key: 'servicos',
              to: '/servicos',
              label: 'Serviços',
              icon: <NavIconServices className="h-6 w-6" />,
            },
            {
              kind: 'button',
              key: 'mais',
              label: 'Mais',
              active: moreNavActive || mobileMoreOpen,
              badgeCount: reminderCount,
              icon: <NavIconMore className="h-6 w-6" />,
              onClick: () => setMobileMoreOpen(true),
            },
          ]}
        />
        <MobileNavMoreSheet
          open={mobileMoreOpen}
          onClose={() => setMobileMoreOpen(false)}
          showAdminUsers={Boolean(user && isStaffAdmin(user))}
          reminderCount={reminderCount}
        />
      </div>
    </div>
  )
}
