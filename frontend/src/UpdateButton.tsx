import { useEffect, useRef, useState } from 'react'
import { api, type UpdateStatus } from './api'
import { DANGER, FONT_SIZE_META, SUCCESS, TEXT_FAINT, TEXT_MUTED } from './theme'

const POLL_INTERVAL_MS = 2000
// Installieren: Datei von Drive holen, Programm laden, Neustart – großzügig.
const POLL_TIMEOUT_MS = 5 * 60_000

function versionLabel(v: string | null | undefined): string {
  return !v || v === 'entwicklung' ? 'Entwicklungsstand' : v
}

/**
 * Seitenleiste: installierte Version, „Nach Update suchen“ und – wenn eine
 * neuere freigegebene Version im Drive-Ordner „Updates“ liegt – „vX
 * installieren“ (P1-17, E-56). Die Arbeit macht scripts/update-watcher.ps1
 * unter Windows (der Container kann sich nicht selbst erneuern).
 */
export function UpdateButton() {
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollStartedAt = useRef(0)
  const installing = useRef<string | null>(null)

  useEffect(() => {
    api.getUpdateStatus().then(setStatus).catch(() => {})
    return () => stopPolling()
  }, [])

  function stopPolling() {
    if (pollTimer.current) clearInterval(pollTimer.current)
    pollTimer.current = null
  }

  function startPolling() {
    stopPolling()
    pollStartedAt.current = Date.now()
    pollTimer.current = setInterval(async () => {
      if (Date.now() - pollStartedAt.current > POLL_TIMEOUT_MS) {
        stopPolling()
        setError('Keine Antwort vom Update-Helfer – läuft er auf diesem Laptop?')
        return
      }
      try {
        const s = await api.getUpdateStatus()
        setStatus(s)
        if (s.state === 'success' || s.state === 'error') {
          stopPolling()
          // Neue Version läuft → Turnierleitung neu laden, damit auch die Oberfläche neu ist.
          if (s.state === 'success' && installing.current && s.installed === installing.current) {
            setTimeout(() => window.location.reload(), 2500)
          }
          installing.current = null
        }
      } catch {
        // Während des Neustarts ist der Server kurz weg – weiter abfragen.
      }
    }, POLL_INTERVAL_MS)
  }

  async function run(action: () => Promise<UpdateStatus>) {
    setError(null)
    try {
      setStatus(await action())
      startPolling()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update-Helfer nicht erreichbar.')
    }
  }

  const running = status?.state === 'running'
  const available = status?.available ?? null
  const shown = error ?? (status && status.state !== 'idle' ? status.message : null)
  const msgColor = status?.state === 'error' ? DANGER : status?.state === 'success' ? SUCCESS : TEXT_FAINT

  return (
    <div data-testid="update-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={{ fontSize: FONT_SIZE_META, color: TEXT_MUTED }}>
        Installiert: <strong data-testid="installed-version">{versionLabel(status?.installed)}</strong>
        {available && (
          <>
            {' · '}Verfügbar: <strong style={{ color: '#f4c52d' }}>{available}</strong>
          </>
        )}
      </span>
      {available && !running ? (
        <button
          type="button"
          className="primary"
          onClick={() => {
            installing.current = available
            void run(() => api.installUpdate(available))
          }}
        >
          {available} installieren
        </button>
      ) : (
        <button type="button" onClick={() => run(api.checkUpdate)} disabled={running}>
          {running ? 'Bitte warten…' : 'Nach Update suchen'}
        </button>
      )}
      {shown && <span style={{ fontSize: FONT_SIZE_META, color: error ? DANGER : msgColor, lineHeight: 1.3 }}>{shown}</span>}
    </div>
  )
}
