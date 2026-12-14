import {
  normalizeClientEmailKey,
  normalizeClientNameKey,
  phoneDigits,
} from './formatters'
import type { Client } from '../types'

export type ClientDuplicateChecks = {
  existingByPhone: Client | null
  existingByEmail: Client | null
  existingByNameEmail: Client | null
  blocked: boolean
}

export function getClientDuplicateChecks(
  clients: Client[],
  fields: { full_name: string; phone: string; email: string },
  excludeClientId?: number,
): ClientDuplicateChecks {
  const pool =
    excludeClientId !== undefined ? clients.filter((c) => c.id !== excludeClientId) : clients

  const phoneKey = phoneDigits(fields.phone)
  const emailTrimmed = fields.email.trim()
  const emailKey = emailTrimmed ? normalizeClientEmailKey(emailTrimmed) : ''
  const nameKey = normalizeClientNameKey(fields.full_name)

  let existingByPhone: Client | null = null
  let existingByEmail: Client | null = null
  let existingByNameEmail: Client | null = null

  if (phoneKey.length >= 10) {
    existingByPhone = pool.find((c) => phoneDigits(c.phone) === phoneKey) ?? null
  }
  if (emailKey) {
    existingByEmail = pool.find((c) => c.email && normalizeClientEmailKey(c.email) === emailKey) ?? null
  }
  if (nameKey.length >= 2 && emailKey) {
    existingByNameEmail =
      pool.find(
        (c) =>
          c.email &&
          normalizeClientNameKey(c.full_name) === nameKey &&
          normalizeClientEmailKey(c.email) === emailKey,
      ) ?? null
  }

  return {
    existingByPhone,
    existingByEmail,
    existingByNameEmail,
    blocked: Boolean(existingByPhone || existingByEmail),
  }
}