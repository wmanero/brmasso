import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

type ItemProps = {
  to: string
  label: string
  end?: boolean
  accent?: boolean
  children: ReactNode
}

function MobileNavItem({ to, label, end, accent, children }: ItemProps) {
  return (
    <NavLink to={to} end={end} className="flex min-w-0 flex-1">
      {({ isActive }) => {
        const iconWrap = accent
          ? isActive
            ? 'bg-violet-100 text-violet-800 ring-2 ring-violet-200'
            : 'bg-violet-700 text-white shadow-md shadow-violet-700/25'
          : isActive
            ? 'bg-violet-100 text-violet-700'
            : 'bg-zinc-100 text-zinc-500'

        return (
          <span className="flex w-full flex-col items-center gap-1 px-1 pb-1 pt-2">
            <span className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${iconWrap}`}>
              {children}
            </span>
            <span
              className={`max-w-full truncate text-[11px] leading-tight ${
                isActive ? 'font-semibold text-violet-800' : 'font-medium text-zinc-500'
              }`}
            >
              {label}
            </span>
          </span>
        )
      }}
    </NavLink>
  )
}

type MobileBottomNavProps = {
  items: Array<{
    to: string
    label: string
    end?: boolean
    accent?: boolean
    icon: ReactNode
  }>
}

export function MobileBottomNav({ items }: MobileBottomNavProps) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-lg px-1">
        {items.map((item) => (
          <MobileNavItem key={item.to} to={item.to} label={item.label} end={item.end} accent={item.accent}>
            {item.icon}
          </MobileNavItem>
        ))}
      </div>
    </nav>
  )
}
