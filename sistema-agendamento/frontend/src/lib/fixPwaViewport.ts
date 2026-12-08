const VIEWPORT_RELOAD_KEY = 'ebr-pwa-viewport-reload'

function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/**
 * Em alguns Androids o PWA abre com layout ~980px (como desktop), encolhendo a UI inteira.
 * Forçamos largura do viewport para a menor dimensão física em CSS px e recarregamos uma vez.
 */
export function fixPwaViewport(): void {
  if (!isStandaloneDisplayMode()) return

  const cssPortraitWidth = Math.min(window.screen.width, window.screen.height)
  if (cssPortraitWidth < 320 || cssPortraitWidth > 900) return

  const layoutTooWide = window.innerWidth > cssPortraitWidth + 40
  if (!layoutTooWide) return

  const meta = document.querySelector('meta[name="viewport"]')
  if (!meta) return

  const content = `width=${cssPortraitWidth}, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content`
  if (meta.getAttribute('content') !== content) {
    meta.setAttribute('content', content)
  }

  if (!sessionStorage.getItem(VIEWPORT_RELOAD_KEY)) {
    sessionStorage.setItem(VIEWPORT_RELOAD_KEY, '1')
    window.location.reload()
  }
}