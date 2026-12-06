/**
 * P1-35 / E-42: Läuft die Tablet-Ansicht in der App „LPD Turnier“? Die App
 * stellt `window.LPDApp` bereit (WebView-Brücke, MainActivity.kt).
 */
interface LpdAppBridge {
  isApp(): boolean
  appKey(): string
  version(): string
  address(): string
  openMenu(): void
}

declare global {
  interface Window {
    LPDApp?: LpdAppBridge
  }
}

export function lpdApp(): LpdAppBridge | null {
  return typeof window.LPDApp?.isApp === 'function' ? window.LPDApp : null
}

/**
 * Alle Anfragen der App an den Laptop tragen den App-Schlüssel (Header
 * X-LPD-App-Key). Einmal beim Start, nur in der App und nur für /api-Aufrufe
 * an denselben Server.
 */
export function installAppKeyHeader(): void {
  const app = lpdApp()
  if (!app) return
  const key = app.appKey()
  if (!key) return
  const original = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const target = new URL(url, window.location.href)
    if (target.origin !== window.location.origin || !target.pathname.startsWith('/api/')) return original(input, init)
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    headers.set('X-LPD-App-Key', key)
    return original(input, { ...init, headers })
  }
}
