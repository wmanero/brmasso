import { describe, expect, it } from 'vitest'
import type { Service } from '../types'
import {
  joinServiceNames,
  normalizeServiceName,
  parseServiceNames,
  suggestedDurationMinutes,
} from './serviceNames'

function service(partial: Pick<Service, 'id' | 'title' | 'default_duration_minutes'>): Service {
  return {
    category: 'massagens',
    is_active: true,
    sort_order: partial.id,
    ...partial,
  }
}

const catalog = [
  service({ id: 1, title: 'Massagem Relaxante', default_duration_minutes: 50 }),
  service({ id: 2, title: 'Drenagem Linfática', default_duration_minutes: 50 }),
  service({ id: 3, title: 'Pedras Quentes', default_duration_minutes: 40 }),
]

describe('serviceNames', () => {
  it('junta vários serviços com separador legível', () => {
    expect(joinServiceNames(['Massagem Relaxante', 'Drenagem Linfática'])).toBe(
      'Massagem Relaxante + Drenagem Linfática',
    )
  })

  it('reconhece um serviço já salvo', () => {
    expect(parseServiceNames('Massagem Relaxante', catalog)).toEqual(['Massagem Relaxante'])
  })

  it('separa uma sessão com mais de um serviço e ignora maiúsculas', () => {
    expect(parseServiceNames('massagem relaxante + Drenagem Linfática', catalog)).toEqual([
      'Massagem Relaxante',
      'Drenagem Linfática',
    ])
  })

  it('mantém texto antigo que não está no catálogo', () => {
    expect(parseServiceNames('Combo especial da casa', catalog)).toEqual(['Combo especial da casa'])
  })

  it('não quebra um título do catálogo que contenha o separador', () => {
    const withPlus = [
      service({ id: 4, title: 'Spa + pedras', default_duration_minutes: 60 }),
      service({ id: 1, title: 'Massagem Relaxante', default_duration_minutes: 50 }),
    ]
    expect(parseServiceNames('Spa + pedras', withPlus)).toEqual(['Spa + pedras'])
    expect(parseServiceNames('Spa + pedras + Massagem Relaxante', withPlus)).toEqual([
      'Spa + pedras',
      'Massagem Relaxante',
    ])
  })

  it('sugere a maior duração padrão dos serviços conhecidos', () => {
    expect(suggestedDurationMinutes(['Massagem Relaxante', 'Pedras Quentes'], catalog)).toBe(50)
    expect(suggestedDurationMinutes(['Combo especial da casa'], catalog)).toBeUndefined()
    expect(
      suggestedDurationMinutes(['Pedras Quentes', 'Combo especial da casa'], catalog),
    ).toBe(40)
  })

  it('normaliza o texto salvo para os títulos do catálogo', () => {
    expect(normalizeServiceName('drenagem linfática + massagem relaxante', catalog)).toBe(
      'Drenagem Linfática + Massagem Relaxante',
    )
  })
})
