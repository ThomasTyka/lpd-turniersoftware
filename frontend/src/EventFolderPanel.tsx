import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, PackageConflictError, type EventSummary } from './api'
import { formatSize, formatStand, listPackages, parseUtc, writePackage, type FolderPackage } from './eventFolder'
import { useEventFolder } from './useEventFolder'
import { BORDER, DANGER, FONT_DISPLAY, SURFACE, SUCCESS, TEXT, TEXT_FAINT, TEXT_MUTED, buttonStyle, panelHeadStyle, panelStyle, tableStyle, tdStyle, thStyle } from './theme'

type Row = FolderPackage & { local: EventSummary | undefined }

function rowState(r: Row): { label: string; tone: 'new' | 'same' | 'newer' | 'older' } {
  if (!r.local) return { label: 'Noch nicht geladen', tone: 'new' }
  const local = r.local.packageStand ? parseUtc(r.local.packageStand).getTime() : 0
  const file = parseUtc(r.manifest.exportedAt).getTime()
  if (Math.abs(file - local) < 1000) return { label: 'Geladen, gleicher Stand', tone: 'same' }
  if (file > local) return { label: 'Neuerer Stand in der Datei', tone: 'newer' }
  return { label: 'Laptop hat neueren Stand', tone: 'older' }
}

/**
 * Eventliste: Bereich „Im Event-Ordner“ – alle Event-Dateien mit Stand,
 * Knopf „Laden“ bzw. „Aktualisieren“ (P1-06). Überschreiben nur nach
 * Rückfrage, mit deutlicher Warnung, wenn schon Spiele gespielt wurden.
 */
export function EventFolderPanel({ events, onLoaded }: { events: EventSummary[]; onLoaded: () => void }) {
  const ef = useEventFolder()
  const [packages, setPackages] = useState<FolderPackage[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [conflict, setConflict] = useState<{ pkg: FolderPackage; info: PackageConflictError } | null>(null)

  const refresh = useCallback(async (folder: FileSystemDirectoryHandle) => {
    setError(null)
    try {
      setPackages(await listPackages(folder))
    } catch {
      setPackages(null)
      setError('Event-Ordner nicht erreichbar – läuft Google Drive?')
    }
  }, [])

  useEffect(() => {
    if (ef.state === 'ready' && ef.folder) void refresh(ef.folder)
  }, [ef.state, ef.folder, refresh])

  const load = async (pkg: FolderPackage, overwrite: boolean) => {
    setBusy(pkg.fileName)
    setError(null)
    setMessage(null)
    try {
      const file = await pkg.handle.getFile()
      const result = await api.importPackage(file, overwrite)
      setConflict(null)
      setMessage(`„${result.name}“ ${result.replaced ? 'aktualisiert' : 'geladen'} – Stand ${formatStand(result.stand)}.`)
      onLoaded()
    } catch (err) {
      if (err instanceof PackageConflictError) setConflict({ pkg, info: err })
      else setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  if (!ef.supported) return null

  const rows: Row[] = (packages ?? []).map((p) => ({ ...p, local: events.find((e) => e.id === p.manifest.eventId) }))
  const folderName = ef.folder?.name

  return (
    <section data-testid="events-folder" style={panelStyle()}>
      <div style={panelHeadStyle()}>
        <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>
          Im Event-Ordner {folderName && <span style={{ color: TEXT_FAINT, fontWeight: 400, fontSize: '0.8rem' }}>· {folderName}</span>}
        </h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {ef.state === 'ready' && ef.folder && (
            <button type="button" onClick={() => refresh(ef.folder!)} style={buttonStyle('', 'secondary', 'sm')}>
              Aktualisieren
            </button>
          )}
          {ef.state !== 'loading' && (
            <button type="button" onClick={() => ef.choose()} style={buttonStyle('', 'secondary', 'sm')}>
              {ef.folder ? 'Ordner ändern' : 'Event-Ordner wählen'}
            </button>
          )}
        </div>
      </div>
      <div style={{ padding: '0 1.1rem 0.9rem' }}>
        {ef.state === 'none' && (
          <p style={{ margin: 0, color: TEXT_MUTED, fontSize: '0.85rem' }}>
            Noch kein Event-Ordner gewählt. Einmal „Event-Ordner wählen“ und den Drive-Ordner <strong>Meine Ablage\LPD Events</strong> auswählen.
          </p>
        )}
        {ef.state === 'permission' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
            <p style={{ margin: 0, color: TEXT_MUTED, fontSize: '0.85rem' }}>Chrome braucht einmal die Erlaubnis für den Ordner „{folderName}“.</p>
            <button type="button" className="primary" onClick={() => ef.ensure()}>
              Zugriff erlauben
            </button>
          </div>
        )}
        {error && (
          <p role="alert" style={{ margin: '0 0 0.6rem', color: DANGER, fontSize: '0.85rem' }}>
            {error}
          </p>
        )}
        {message && <p style={{ margin: '0 0 0.6rem', color: SUCCESS, fontSize: '0.85rem' }}>{message}</p>}
        {ef.state === 'ready' && packages && packages.length === 0 && !error && (
          <p style={{ margin: 0, color: TEXT_MUTED, fontSize: '0.85rem' }}>Keine Event-Dateien im Ordner.</p>
        )}
      </div>
      {ef.state === 'ready' && rows.length > 0 && (
        <table style={tableStyle()}>
          <thead>
            <tr>
              <th style={thStyle()}>Name</th>
              <th style={thStyle()}>Datum</th>
              <th style={thStyle()}>Firma</th>
              <th style={thStyle()}>Spieler</th>
              <th style={thStyle()}>Stand der Datei</th>
              <th style={thStyle()}>Auf diesem Laptop</th>
              <th style={thStyle()} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = rowState(r)
              return (
                <tr key={r.fileName} data-testid="folder-row">
                  <td style={{ ...tdStyle(), fontWeight: 600 }}>
                    {r.manifest.name}
                    {r.manifest.withResults && (
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', fontWeight: 700, color: '#f4c52d', border: '1px solid #f4c52d', borderRadius: 4, padding: '0 0.3rem' }}>
                        mit Ergebnissen
                      </span>
                    )}
                    <div style={{ fontSize: '0.72rem', color: TEXT_FAINT, fontWeight: 400 }}>
                      {r.fileName} · {formatSize(r.size)}
                      {r.manifest.hasWelcomeVideo ? ' · mit Welcome-Video' : ''}
                      {r.manifest.withResults ? ` · ${r.manifest.gameCount ?? 0} Spiele` : ''}
                    </div>
                  </td>
                  <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{new Date(r.manifest.eventDate).toLocaleDateString('de-DE')}</td>
                  <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{r.manifest.customerName}</td>
                  <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{r.manifest.playerCount}</td>
                  <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{formatStand(r.manifest.exportedAt)}</td>
                  <td style={{ ...tdStyle(), color: st.tone === 'newer' ? '#f4c52d' : st.tone === 'older' ? DANGER : TEXT_MUTED }}>{st.label}</td>
                  <td style={{ ...tdStyle(), textAlign: 'right' }}>
                    <button
                      type="button"
                      className={st.tone === 'new' || st.tone === 'newer' ? 'primary' : undefined}
                      style={st.tone === 'new' || st.tone === 'newer' ? undefined : buttonStyle('', 'secondary', 'sm')}
                      disabled={busy !== null}
                      onClick={() => load(r, false)}
                    >
                      {busy === r.fileName ? 'Wird geladen…' : r.local ? 'Aktualisieren' : 'Laden'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {conflict &&
        createPortal(
          <OverwriteDialog
            info={conflict.info}
            busy={busy !== null}
            onCancel={() => setConflict(null)}
            onConfirm={() => load(conflict.pkg, true)}
          />,
          document.body,
        )}
    </section>
  )
}

function OverwriteDialog({ info, busy, onCancel, onConfirm }: { info: PackageConflictError; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="regie"
      data-testid="overwrite-dialog"
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.65)', display: 'grid', placeItems: 'center' }}
      onClick={() => !busy && onCancel()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: SURFACE, color: TEXT, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '1.4rem 1.6rem', width: 480, maxWidth: 'calc(100vw - 2rem)' }}
      >
        <h2 style={{ margin: '0 0 0.8rem', fontFamily: FONT_DISPLAY, fontSize: '1.35rem' }}>Event überschreiben?</h2>
        <p style={{ margin: '0 0 0.6rem', lineHeight: 1.45 }}>
          <strong>„{info.eventName}“</strong> ist schon auf diesem Laptop (Stand {formatStand(info.existingStand)}). Mit dem Stand der Datei vom{' '}
          <strong>{formatStand(info.fileStand)}</strong> überschreiben?
        </p>
        <p style={{ margin: '0 0 1rem', color: TEXT_MUTED, fontSize: '0.85rem', lineHeight: 1.45 }}>
          Einstellungen, Spieler, Teams, Boards, Logo und Welcome-Video kommen aus der Datei
          {info.fileWithResults ? <>, dazu alle Spielstände ({info.fileGameCount} Spiele)</> : null}. Gekoppelte Tablets bleiben gekoppelt.
        </p>
        {info.gameCount > 0 && !info.fileWithResults && (
          <p role="alert" style={{ margin: '0 0 1rem', padding: '0.6rem 0.8rem', border: `1px solid ${DANGER}`, borderRadius: 6, color: DANGER, fontSize: '0.88rem', lineHeight: 1.45 }}>
            Achtung: Auf diesem Laptop wurden schon <strong>{info.gameCount} Spiele</strong> zu diesem Event gespielt. Sie gehen beim Überschreiben verloren.
          </p>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" onClick={onCancel} disabled={busy} style={buttonStyle('', 'secondary')}>
            Abbrechen
          </button>
          <button
            type="button"
            className={info.gameCount > 0 && !info.fileWithResults ? undefined : 'primary'}
            style={info.gameCount > 0 && !info.fileWithResults ? { ...buttonStyle('', 'secondary'), borderColor: DANGER, color: DANGER } : undefined}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Wird geladen…' : 'Überschreiben'}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Event-Ansicht: „In Event-Ordner exportieren“ (P1-05). Schreibt die Datei
 * direkt in den Ordner (Drive lädt hoch) und zeigt den Stand.
 */
export function ExportToFolderButton({
  eventId,
  packageStand,
  onExported,
  results = false,
}: {
  eventId: string
  packageStand: string | null | undefined
  onExported: () => void
  /** P1-07: Ergebnis-Datei mit allen Spielständen (nach dem Event, fürs Büro). */
  results?: boolean
}) {
  const ef = useEventFolder()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  if (!ef.supported) return null

  const run = async () => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const folder = await ef.ensure()
      if (!folder) return
      const response = await api.exportPackage(eventId, results)
      const fileName = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1]
      const name = fileName ? decodeURIComponent(fileName) : `${eventId}.lpdevent`
      await writePackage(folder, name, response)
      setDone(`Gespeichert in „${folder.name}“: ${name}`)
      onExported()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-testid={results ? 'results-to-folder' : 'export-to-folder'} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.8rem' }}>
      <span style={{ color: TEXT_MUTED }}>{results ? 'Nach dem Event: alle Spielstände fürs Büro' : `Event-Datei · Stand ${formatStand(packageStand)}`}</span>
      <button type="button" onClick={run} disabled={busy || ef.state === 'loading'} style={buttonStyle('', 'secondary')}>
        {busy ? 'Wird gespeichert…' : results ? 'Ergebnisse in Event-Ordner speichern' : ef.folder ? 'In Event-Ordner exportieren' : 'Event-Ordner wählen und exportieren'}
      </button>
      {done && <span style={{ color: SUCCESS }}>{done}</span>}
      {error && (
        <span role="alert" style={{ color: DANGER }}>
          {error}
        </span>
      )}
    </div>
  )
}
