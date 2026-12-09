import { describe, expect, it } from 'vitest'
import {
  datetimeLocalFieldToApi,
  monthApiRange,
  parseApiDateTime,
  splitDatetimeLocal,
  toDatetimeLocalField,
} from './datetime'

describe('datetime', () => {
  it('datetimeLocalFieldToApi adiciona segundos', () => {
    expect(datetimeLocalFieldToApi('2030-05-10T14:30')).toBe('2030-05-10T14:30:00')
    expect(datetimeLocalFieldToApi('2030-05-10T14:30:45')).toBe('2030-05-10T14:30:45')
  })

  it('parseApiDateTime ignora Z de versões antigas', () => {
    const fromLocal = parseApiDateTime('2030-05-10T14:30:00')
    const fromZ = parseApiDateTime('2030-05-10T14:30:00Z')
    expect(fromLocal.getHours()).toBe(fromZ.getHours())
  })

  it('split e join datetime local', () => {
    expect(splitDatetimeLocal('2030-05-10T14:30')).toEqual({ date: '2030-05-10', time: '14:30' })
  })

  it('toDatetimeLocalField é reversível com API naive', () => {
    const iso = '2030-08-20T09:15:00'
    expect(toDatetimeLocalField(iso)).toBe('2030-08-20T09:15')
  })

  it('monthApiRange cobre o mês civil', () => {
    const { from, to } = monthApiRange(2026, 2)
    expect(from.startsWith('2026-02-01')).toBe(true)
    expect(to.startsWith('2026-02-28')).toBe(true)
  })
})