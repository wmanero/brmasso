import type { ReactNode } from 'react'
import { SERVICE_CATEGORIES } from '../data/services'
import {
  joinServiceNames,
  parseServiceNames,
  suggestedDurationMinutes,
} from '../lib/serviceNames'
import type { Service } from '../types'

type Props = {
  services: Service[]
  value: string
  onChange: (serviceName: string, suggestedDurationMinutes?: number) => void
  className?: string
}

function servicesGroupedByCategory(services: Service[], includeTitles: string[] = []) {
  const include = new Set(includeTitles)
  const visible = services.filter((service) => service.is_active || include.has(service.title))
  return SERVICE_CATEGORIES.map((cat) => ({
    label: cat.label,
    items: visible
      .filter((service) => service.category === cat.id)
      .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, 'pt-BR')),
  })).filter((group) => group.items.length > 0)
}

export function ServiceSelect({ services, value, onChange, className = 'mt-1' }: Props) {
  const selected = parseServiceNames(value, services)
  const groups = servicesGroupedByCategory(services, selected)
  const knownTitles = new Set(services.map((service) => service.title))
  const legacy = selected.filter((title) => !knownTitles.has(title))

  function commit(next: string[]) {
    onChange(joinServiceNames(next), suggestedDurationMinutes(next, services))
  }

  function toggle(title: string) {
    if (selected.includes(title)) commit(selected.filter((name) => name !== title))
    else commit([...selected, title])
  }

  return (
    <div className={className}>
      <div
        role="group"
        aria-label="Serviços da sessão"
        className="space-y-2 rounded-xl border border-zinc-300 bg-white px-4 py-3"
      >
        {legacy.length > 0 ? (
          <ServiceGroup label="Cadastro anterior">
            {legacy.map((title) => (
              <ServiceCheckbox key={title} title={title} checked onChange={() => toggle(title)} />
            ))}
          </ServiceGroup>
        ) : null}
        {groups.map((group) => (
          <ServiceGroup key={group.label} label={group.label}>
            {group.items.map((item) => (
              <ServiceCheckbox
                key={item.id}
                title={item.is_active ? item.title : `${item.title} (inativo)`}
                detail={`${item.default_duration_minutes} min`}
                checked={selected.includes(item.title)}
                onChange={() => toggle(item.title)}
              />
            ))}
          </ServiceGroup>
        ))}
        {groups.length === 0 && legacy.length === 0 ? (
          <p className="px-1.5 py-2 text-sm text-zinc-500">Nenhum serviço cadastrado</p>
        ) : null}
      </div>
    </div>
  )
}

function ServiceGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="px-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
        {label}
      </legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  )
}

function ServiceCheckbox({
  title,
  detail,
  checked,
  onChange,
}: {
  title: string
  detail?: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-violet-50">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-3.5 w-3.5 shrink-0 accent-violet-700"
      />
      <span className="min-w-0 text-sm leading-5 text-zinc-900">
        {title}
        {detail ? <span className="ml-1.5 text-xs text-zinc-500">{detail}</span> : null}
      </span>
    </label>
  )
}
