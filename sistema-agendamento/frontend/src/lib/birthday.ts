const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

export function monthLabel(month: number): string {
  return MONTH_NAMES[month - 1] ?? String(month)
}

export function formatBirthdayDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split('-')
  if (!month || !day) return isoDate
  return `${day}/${month}`
}

/** Idade que passa a fazer no ano corrente (referencia opcional). */
export function turningAge(isoDate: string, referenceYear = new Date().getFullYear()): number | null {
  const year = Number(isoDate.slice(0, 4))
  if (!Number.isFinite(year) || year < 1900) return null
  return referenceYear - year
}

export function currentMonthYearValue(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function monthFromMonthYear(value: string): number {
  const part = value.split('-')[1]
  return Number(part) || new Date().getMonth() + 1
}
