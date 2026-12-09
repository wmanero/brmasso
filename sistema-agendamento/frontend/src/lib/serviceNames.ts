import type { Service } from '../types'

/** Separador visível entre serviços da mesma sessão (agenda, WhatsApp, relatórios). */
export const SERVICE_NAME_SEPARATOR = ' + '

export function joinServiceNames(names: string[]): string {
  return names
    .map((name) => name.trim())
    .filter(Boolean)
    .join(SERVICE_NAME_SEPARATOR)
}

function matchService(services: Service[], title: string): Service | undefined {
  const trimmed = title.trim()
  if (!trimmed) return undefined
  return (
    services.find((service) => service.title === trimmed) ??
    services.find((service) => service.title.toLowerCase() === trimmed.toLowerCase())
  )
}

function consumeTitle(text: string, title: string): string | null {
  const same = text.toLowerCase() === title.toLowerCase()
  const prefixed = text.toLowerCase().startsWith(title.toLowerCase() + SERVICE_NAME_SEPARATOR)
  if (!same && !prefixed) return null
  const rest = text.slice(title.length)
  return prefixed ? rest.slice(SERVICE_NAME_SEPARATOR.length).trim() : ''
}

/** Lê o texto salvo e devolve os nomes, casando com o catálogo quando possível. */
export function parseServiceNames(stored: string, services: Service[]): string[] {
  const trimmed = stored.trim()
  if (!trimmed) return []

  const whole = matchService(services, trimmed)
  if (whole) return [whole.title]

  const byLength = [...services].sort((a, b) => b.title.length - a.title.length)
  const names: string[] = []
  let rest = trimmed

  while (rest) {
    const match = byLength.find((service) => consumeTitle(rest, service.title) !== null)
    if (match) {
      if (!names.includes(match.title)) names.push(match.title)
      rest = consumeTitle(rest, match.title) ?? ''
      continue
    }

    const separatorAt = rest.indexOf(SERVICE_NAME_SEPARATOR)
    const chunk = (separatorAt === -1 ? rest : rest.slice(0, separatorAt)).trim()
    if (chunk && !names.includes(chunk)) names.push(chunk)
    const next = separatorAt === -1 ? '' : rest.slice(separatorAt + SERVICE_NAME_SEPARATOR.length).trim()
    if (next === rest) break
    rest = next
  }

  return names
}

export function normalizeServiceName(stored: string, services: Service[]): string {
  return joinServiceNames(parseServiceNames(stored, services))
}

/** Maior duração padrão entre os serviços conhecidos. Nomes fora do catálogo não entram. */
export function suggestedDurationMinutes(names: string[], services: Service[]): number | undefined {
  let longest: number | undefined
  for (const name of names) {
    const service = matchService(services, name)
    if (!service) continue
    if (longest === undefined || service.default_duration_minutes > longest) {
      longest = service.default_duration_minutes
    }
  }
  return longest
}
