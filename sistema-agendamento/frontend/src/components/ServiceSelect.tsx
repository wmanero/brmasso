import { SERVICE_CATEGORIES } from '../data/services'
import type { Service } from '../types'

type Props = {
  services: Service[]
  value: string
  onChange: (title: string, defaultDurationMinutes?: number) => void
  className?: string
  required?: boolean
  allowLegacy?: boolean
}

function findServiceByTitle(services: Service[], title: string): Service | undefined {
  return services.find((s) => s.title === title)
}

export function servicesGroupedByCategory(services: Service[]) {
  const active = services.filter((s) => s.is_active)
  return SERVICE_CATEGORIES.map((cat) => ({
    label: cat.label,
    items: active
      .filter((s) => s.category === cat.id)
      .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, 'pt-BR')),
  })).filter((group) => group.items.length > 0)
}

export function normalizeServiceName(stored: string, services: Service[]): string {
  if (findServiceByTitle(services, stored)) return stored
  const match = services.find((s) => s.title.toLowerCase() === stored.toLowerCase())
  return match?.title ?? stored
}

export function ServiceSelect({
  services,
  value,
  onChange,
  className = 'field-select mt-1',
  required,
  allowLegacy,
}: Props) {
  const groups = servicesGroupedByCategory(services)
  const known = findServiceByTitle(services, value)

  return (
    <select
      required={required}
      value={known ? value : allowLegacy && value ? value : ''}
      onChange={(e) => {
        const title = e.target.value
        const service = findServiceByTitle(services, title)
        onChange(title, service?.default_duration_minutes)
      }}
      className={className}
    >
      {!known && allowLegacy && value ? (
        <option value={value}>{value} (cadastro anterior)</option>
      ) : null}
      {!value ? <option value="">Selecione</option> : null}
      {groups.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.items.map((item) => (
            <option key={item.id} value={item.title}>
              {item.title}
            </option>
          ))}
        </optgroup>
      ))}
      {groups.length === 0 ? (
        <option value="" disabled>
          Nenhum serviço cadastrado
        </option>
      ) : null}
    </select>
  )
}
