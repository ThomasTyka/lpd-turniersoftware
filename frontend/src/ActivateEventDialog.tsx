import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ActiveEventConflictError, api } from './api'
import { BORDER, DANGER, FONT_DISPLAY, SURFACE, TEXT, TEXT_MUTED, buttonStyle } from './theme'

/**
 * P1-04 / E-52: Pro Laptop genau ein aktives Event. Ist schon ein anderes
 * aktiv, fragt die Turnierleitung vor dem Umschalten nach; das bisher
 * aktive Event kommt dann ins Archiv. Gilt für die Eventliste und die
 * Event-Ansicht gleichermaßen.
 */
export function useEventStatusChange(onChanged: () => void): {
  change: (eventId: string, eventName: string, status: string) => Promise<void>
  dialog: ReactNode
} {
  const [pending, setPending] = useState<{ eventId: string; eventName: string; activeName: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const change = async (eventId: string, eventName: string, status: string) => {
    try {
      await api.setEventStatus(eventId, status)
      onChanged()
    } catch (err) {
      if (err instanceof ActiveEventConflictError) {
        setError(null)
        setPending({ eventId, eventName, activeName: err.activeEventName })
      } else throw err
    }
  }

  const confirm = async () => {
    if (!pending) return
    setBusy(true)
    setError(null)
    try {
      await api.setEventStatus(pending.eventId, 'Active', true)
      setPending(null)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const dialog = pending
    ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          className="regie"
          aria-labelledby="activate-event-title"
          data-testid="activate-event-dialog"
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.65)', display: 'grid', placeItems: 'center' }}
          onClick={() => !busy && setPending(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: SURFACE, color: TEXT, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '1.4rem 1.6rem', width: 460, maxWidth: 'calc(100vw - 2rem)' }}
          >
            <h2 id="activate-event-title" style={{ margin: '0 0 0.8rem', fontFamily: FONT_DISPLAY, fontSize: '1.35rem' }}>
              Event umschalten?
            </h2>
            <p style={{ margin: '0 0 0.6rem', lineHeight: 1.45 }}>
              <strong>„{pending.activeName}“</strong> ist gerade aktiv. Auf <strong>„{pending.eventName}“</strong> umschalten?
            </p>
            <p style={{ margin: '0 0 1.2rem', color: TEXT_MUTED, fontSize: '0.85rem', lineHeight: 1.45 }}>
              Alle Tablets, Board-Monitore und die Leinwand wechseln dann auf das neue Event. „{pending.activeName}“ kommt ins Archiv
              und bleibt dort mit allen Daten erhalten.
            </p>
            {error && (
              <p role="alert" style={{ color: DANGER, margin: '0 0 0.8rem', fontSize: '0.8rem' }}>
                {error}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button type="button" onClick={() => setPending(null)} disabled={busy} style={buttonStyle('', 'secondary')}>
                Abbrechen
              </button>
              <button type="button" className="primary" onClick={confirm} disabled={busy}>
                {busy ? 'Wird umgeschaltet…' : 'Umschalten'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null

  return { change, dialog }
}
