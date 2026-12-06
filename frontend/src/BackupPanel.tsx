import { useState } from 'react'
import { createPortal } from 'react-dom'
import { api, type BackupStatus } from './api'
import { useBackupStatus } from './backupStatus'
import { formatStand } from './eventFolder'
import { BORDER, DANGER, FONT_DISPLAY, SUCCESS, SURFACE, TEXT, TEXT_FAINT, TEXT_MUTED, buttonStyle, panelHeadStyle, panelStyle, tableStyle, tdStyle, thStyle } from './theme'

function timeOnly(value: string | null): string {
  if (!value) return '–'
  return formatStand(value).replace(/^.*, /, '')
}

/**
 * Kopfzeile (Seitenleiste) der Turnierleitung: Backup-Stand (P1-08).
 * Grün „Backup 21:43 · Stick L:“, rot „Backup fehlt“ mit Grund.
 */
export function BackupBadge() {
  const { status, reachable } = useBackupStatus()
  if (!reachable || !status) return null
  const ok = status.stickOk
  const label = ok ? `Backup ${timeOnly(status.lastCopyAt ?? status.lastSnapshotAt)} · Stick ${status.drive ?? ''}` : 'Backup fehlt'
  return (
    <div
      data-testid="backup-badge"
      data-ok={ok}
      title={ok ? `Letzte Sicherung: ${formatStand(status.lastSnapshotAt)}` : (status.message ?? 'Kein Backup auf dem Stick')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.45rem',
        padding: '0.4rem 0.6rem',
        borderRadius: '0.5rem',
        border: `1px solid ${ok ? 'rgba(61,220,132,.35)' : DANGER}`,
        background: ok ? 'rgba(61,220,132,.08)' : 'rgba(224,82,82,.12)',
        color: ok ? SUCCESS : DANGER,
        fontSize: '0.78rem',
        fontWeight: 600,
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: ok ? SUCCESS : DANGER, flex: 'none' }} />
      <span>
        {label}
        {!ok && status.message && <span style={{ display: 'block', fontWeight: 400, fontSize: '0.7rem', opacity: 0.9 }}>{status.message}</span>}
      </span>
    </div>
  )
}

/**
 * Eventliste: „Backup vom Stick“ (P1-08, E-44) – am Ersatzlaptop den Stand
 * des Event-Laptops übernehmen. Ersetzt alle Daten dieses Laptops (Rückfrage).
 */
export function BackupRestorePanel({ onRestored }: { onRestored: () => void }) {
  const [waiting, setWaiting] = useState(false)
  const { status, reachable } = useBackupStatus(waiting)
  const [pick, setPick] = useState<BackupStatus['available'][number] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [seenRestoreAt, setSeenRestoreAt] = useState<string | null>(null)

  const restore = status?.restore
  // Fertig gemeldet → Liste neu laden (einmal je Meldung).
  if (waiting && restore && restore.state !== 'waiting' && restore.at !== seenRestoreAt) {
    setSeenRestoreAt(restore.at)
    setWaiting(false)
    if (restore.state === 'done') onRestored()
  }

  if (!reachable || !status) return null
  const others = status.available.filter((b) => b.computer !== status.computer)
  const own = status.available.find((b) => b.computer === status.computer)

  const start = async () => {
    if (!pick) return
    setError(null)
    try {
      await api.restoreBackup(pick.computer, pick.file)
      setPick(null)
      setWaiting(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <section data-testid="backup-panel" style={panelStyle()}>
      <div style={panelHeadStyle()}>
        <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Backup vom Stick</h2>
        <span style={{ fontSize: '0.75rem', color: TEXT_FAINT }}>{status.message}</span>
      </div>
      <div style={{ padding: '0 1.1rem 0.9rem', fontSize: '0.85rem', color: TEXT_MUTED }}>
        <p style={{ margin: 0 }}>
          Fällt der Event-Laptop aus: Stick in diesen Laptop stecken und den Stand des Event-Laptops laden. Danach geht es mit allen Spielständen
          weiter, die Tablets verbinden sich von selbst.
        </p>
        {waiting && <p style={{ margin: '0.6rem 0 0', color: '#f4c52d' }}>{restore?.message ?? 'Backup wird geladen …'}</p>}
        {!waiting && restore?.state === 'done' && <p style={{ margin: '0.6rem 0 0', color: SUCCESS }}>Backup geladen ({formatStand(restore.at)}).</p>}
        {!waiting && restore?.state === 'error' && (
          <p role="alert" style={{ margin: '0.6rem 0 0', color: DANGER }}>
            {restore.message}
          </p>
        )}
        {error && (
          <p role="alert" style={{ margin: '0.6rem 0 0', color: DANGER }}>
            {error}
          </p>
        )}
        {own && (
          <p style={{ margin: '0.6rem 0 0', fontSize: '0.78rem', color: TEXT_FAINT }}>
            Eigene Sicherung dieses Laptops ({own.computer}): {formatStand(own.at)}
          </p>
        )}
      </div>
      {others.length > 0 && (
        <table style={tableStyle()}>
          <thead>
            <tr>
              <th style={thStyle()}>Laptop</th>
              <th style={thStyle()}>Stand</th>
              <th style={thStyle()}>Größe</th>
              <th style={thStyle()} />
            </tr>
          </thead>
          <tbody>
            {others.map((b) => (
              <tr key={b.computer} data-testid="backup-row">
                <td style={{ ...tdStyle(), fontWeight: 600 }}>{b.computer}</td>
                <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{formatStand(b.at)}</td>
                <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{Math.max(1, Math.round(b.size / 1024))} KB</td>
                <td style={{ ...tdStyle(), textAlign: 'right' }}>
                  <button type="button" className="primary" disabled={waiting} onClick={() => setPick(b)}>
                    Backup laden
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {pick &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="regie"
            data-testid="restore-dialog"
            style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.65)', display: 'grid', placeItems: 'center' }}
            onClick={() => setPick(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: SURFACE, color: TEXT, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '1.4rem 1.6rem', width: 480, maxWidth: 'calc(100vw - 2rem)' }}
            >
              <h2 style={{ margin: '0 0 0.8rem', fontFamily: FONT_DISPLAY, fontSize: '1.35rem' }}>Backup laden?</h2>
              <p style={{ margin: '0 0 0.6rem', lineHeight: 1.45 }}>
                Stand von <strong>{pick.computer}</strong> vom <strong>{formatStand(pick.at)}</strong> laden?
              </p>
              <p style={{ margin: '0 0 1.2rem', padding: '0.6rem 0.8rem', border: `1px solid ${DANGER}`, borderRadius: 6, color: DANGER, fontSize: '0.88rem', lineHeight: 1.45 }}>
                Alle Daten auf <strong>diesem</strong> Laptop werden durch den Stand vom Stick ersetzt (Events, Spiele, Tablets).
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" onClick={() => setPick(null)} style={buttonStyle('', 'secondary')}>
                  Abbrechen
                </button>
                <button type="button" className="primary" onClick={start}>
                  Backup laden
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  )
}
