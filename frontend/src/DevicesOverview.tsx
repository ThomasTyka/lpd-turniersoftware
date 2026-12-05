import { useEffect, useState } from 'react'
import { api, type BoardDeviceOverview, type DeviceLogEntry } from './api'
import { DANGER, TEXT_FAINT, TEXT_MUTED, buttonStyle, panelHeadStyle, panelStyle, pillStyle, tableStyle, tdStyle, thStyle } from './theme'

const POLL_MS = 5000

function clock(iso: string | null): string {
  return iso ? new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '–'
}

function duration(seconds: number | null): string {
  if (seconds === null) return 'noch nicht zurück'
  if (seconds < 60) return `${seconds} s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} s` : `${m} min`
}

/**
 * Geräteübersicht (P1-32, Stufe 1: nur Tablets): eine Zeile pro Board mit
 * Tablet online/offline, Verbindungsqualität und Abbrüchen, darunter das
 * Protokoll der Abbrüche – alle Boards oder nur das angeklickte.
 * Aktualisiert sich alle 5 s.
 */
export function DevicesOverview({ eventId }: { eventId: string }) {
  const [boards, setBoards] = useState<BoardDeviceOverview[] | null>(null)
  const [log, setLog] = useState<DeviceLogEntry[] | null>(null)
  const [filterBoardId, setFilterBoardId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () => {
      Promise.all([api.getDeviceOverview(eventId), api.getDeviceLog(eventId, filterBoardId ?? undefined)])
        .then(([overview, entries]) => {
          if (cancelled) return
          setBoards(overview)
          setLog(entries)
          setError(null)
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(err instanceof Error ? err.message : String(err))
        })
    }
    load()
    const interval = setInterval(load, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [eventId, filterBoardId])

  const filterName = filterBoardId ? boards?.find((b) => b.boardId === filterBoardId)?.boardName : null
  const online = boards?.filter((b) => b.tablet?.isOnline).length ?? 0
  const withTablet = boards?.filter((b) => b.tablet).length ?? 0

  return (
    <>
      <div style={panelStyle()}>
        <div style={panelHeadStyle()}>
          <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Tablets an den Boards</h2>
          {boards && (
            <span style={{ fontSize: '0.8rem', color: TEXT_MUTED }}>
              {online} von {boards.length} Boards mit Tablet online
              {withTablet > online ? ` · ${withTablet - online} offline` : ''}
            </span>
          )}
        </div>
        {error && (
          <p role="alert" style={{ color: DANGER, padding: '0 1.1rem' }}>
            {error}
          </p>
        )}
        {boards && boards.length === 0 && <p style={{ color: TEXT_MUTED, fontSize: '0.85rem', padding: '0 1.1rem 0.9rem' }}>Für dieses Event sind keine Boards angelegt.</p>}
        {boards && boards.length > 0 && (
          <table style={tableStyle()} data-testid="device-overview">
            <thead>
              <tr>
                <th style={thStyle()}>Board</th>
                <th style={thStyle()}>Tablet</th>
                <th style={thStyle()}>Verbindung</th>
                <th style={thStyle()}>Abbrüche</th>
                <th style={thStyle()}>Letzter Abbruch</th>
                <th style={thStyle()}></th>
              </tr>
            </thead>
            <tbody>
              {boards.map((b) => {
                const t = b.tablet
                return (
                  <tr key={b.boardId} data-testid="device-row" data-board={b.boardNumber}>
                    <td style={{ ...tdStyle(), fontWeight: 700 }}>{b.boardName}</td>
                    <td style={tdStyle()}>
                      {!t ? (
                        <span style={{ color: TEXT_FAINT, fontSize: '0.8rem' }}>kein Tablet</span>
                      ) : t.isOnline ? (
                        <span style={pillStyle('on')}>
                          <span style={{ width: '0.45rem', height: '0.45rem', borderRadius: '50%', background: 'currentColor' }} />
                          online
                        </span>
                      ) : (
                        <span style={pillStyle('off')}>
                          <span style={{ width: '0.45rem', height: '0.45rem', borderRadius: '50%', background: 'currentColor' }} />
                          {t.offlineSince ? `offline seit ${clock(t.offlineSince)}` : 'offline'}
                        </span>
                      )}
                    </td>
                    <td style={tdStyle()}>
                      {t?.isOnline && t.quality && (
                        <span style={pillStyle(t.quality === 'gut' ? 'on' : 'warn')}>
                          {t.quality}
                          {t.latencyMs !== null ? ` (${t.latencyMs} ms)` : ''}
                        </span>
                      )}
                    </td>
                    <td style={tdStyle()}>
                      {t ? (
                        <>
                          {t.disconnectCount}
                          {t.disconnectsRecent > 0 && <span style={{ color: TEXT_FAINT, fontSize: '0.75rem' }}> · {t.disconnectsRecent} in 30 min</span>}
                        </>
                      ) : (
                        ''
                      )}
                    </td>
                    <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{t ? clock(t.lastDisconnectAt) : ''}</td>
                    <td style={tdStyle()}>
                      <button
                        type="button"
                        style={buttonStyle('', 'secondary', 'sm')}
                        onClick={() => setFilterBoardId(filterBoardId === b.boardId ? null : b.boardId)}
                      >
                        {filterBoardId === b.boardId ? 'Alle Boards' : 'Protokoll'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <p style={{ margin: 0, padding: '0.7rem 1.1rem 0.9rem', fontSize: '0.75rem', color: TEXT_FAINT }}>
          „gut“: unter 300 ms und kein Abbruch in den letzten 30 min, sonst „schwach“. Ein ausgeschaltetes Tablet wird nach bis zu ca. 30 s als offline
          angezeigt; sein Board ist dann für ein anderes Tablet frei.
        </p>
      </div>

      <div style={panelStyle()}>
        <div style={panelHeadStyle()}>
          <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Protokoll der Abbrüche{filterName ? ` · ${filterName}` : ''}</h2>
          {filterBoardId && (
            <button type="button" style={buttonStyle('', 'secondary', 'sm')} onClick={() => setFilterBoardId(null)}>
              Alle Boards
            </button>
          )}
        </div>
        {log && log.length === 0 && <p style={{ color: TEXT_MUTED, fontSize: '0.85rem', padding: '0 1.1rem 0.9rem' }}>Keine Abbrüche.</p>}
        {log && log.length > 0 && (
          <table style={tableStyle()} data-testid="device-log">
            <thead>
              <tr>
                <th style={thStyle()}>Getrennt</th>
                <th style={thStyle()}>Board</th>
                <th style={thStyle()}>Wieder da</th>
                <th style={thStyle()}>Dauer</th>
              </tr>
            </thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.id}>
                  <td style={tdStyle()}>{clock(l.disconnectedAt)}</td>
                  <td style={tdStyle()}>
                    {l.boardName}
                    {l.type !== 'Tablet' ? ' (Monitor)' : ''}
                  </td>
                  <td style={tdStyle()}>{l.reconnectedAt ? clock(l.reconnectedAt) : '–'}</td>
                  <td style={{ ...tdStyle(), color: l.durationSeconds === null ? DANGER : TEXT_MUTED }}>{duration(l.durationSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
