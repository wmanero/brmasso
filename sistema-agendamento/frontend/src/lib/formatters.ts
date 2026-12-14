/** Primeira letra de cada palavra em maiuscula (preserva espacos digitados). */
export function formatPersonName(value: string): string {
  return value.replace(/[^\s]+/g, (word) => {
    if (word.length === 0) return word
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  })
}

export function phoneDigits(value: string): string {
  return value.replace(/\D/g, '')
}

/** Busca ignorando maiúsculas e acentos (Bárbara = Barbara). */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

/** Mesma normalização de nome usada no backend para duplicados (nome + e-mail). */
export function normalizeClientNameKey(fullName: string): string {
  return fullName.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function normalizeClientEmailKey(email: string): string {
  return email.trim().toLowerCase()
}

/** Celular BR: (DD) 9XXXX-XXXX ou fixo (DD) XXXX-XXXX */
export function formatBrazilPhone(value: string): string {
  const digits = phoneDigits(value).slice(0, 11)
  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed === '') return false
  return EMAIL_PATTERN.test(trimmed)
}

/** Mensagem de erro ou null se OK. Campo opcional: vazio e valido. */
export function emailFieldError(value: string, optional = true): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return optional ? null : 'Informe um e-mail'
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'E-mail inválido. Use o formato nome@exemplo.com'
  }
  return null
}
