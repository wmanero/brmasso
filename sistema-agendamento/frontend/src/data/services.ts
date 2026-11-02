/** Categorias para cadastro e agrupamento no select de agendamento. */
export const SERVICE_CATEGORIES = [
  { id: 'massagens', label: 'Massagens' },
  { id: 'terapias', label: 'Terapias Corporais' },
  { id: 'relaxamento', label: 'Relaxamento' },
] as const

export function categoryLabel(categoryId: string): string {
  return SERVICE_CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId
}
