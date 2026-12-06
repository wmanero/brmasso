const LOGIN_NOTICE_KEY = 'br_agenda_login_notice'

export const SESSION_EXPIRED_MESSAGE =
  'Sua sessão expirou. Entre novamente com seu e-mail e senha para continuar.'

let unauthorizedHandler: (() => void) | null = null
let handlingUnauthorized = false

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

export function notifySessionExpired() {
  sessionStorage.setItem(LOGIN_NOTICE_KEY, SESSION_EXPIRED_MESSAGE)
}

export function consumeLoginNotice(): string | null {
  const message = sessionStorage.getItem(LOGIN_NOTICE_KEY)
  if (message) sessionStorage.removeItem(LOGIN_NOTICE_KEY)
  return message
}

/** Chamado quando uma requisição autenticada recebe 401 (token expirado ou inválido). */
export function handleUnauthorizedResponse() {
  if (handlingUnauthorized) return
  handlingUnauthorized = true
  notifySessionExpired()
  unauthorizedHandler?.()
  queueMicrotask(() => {
    handlingUnauthorized = false
  })
}