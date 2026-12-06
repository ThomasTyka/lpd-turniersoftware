import { useEffect, useRef, useState } from 'react'
import { api, type EventBranding, type Game, type KoAssignment } from '../api'
import { TopBar } from './TabletParts'

/** Wird ausgelöst, wenn sich am K.O.-Baum etwas ändert (SignalR „koUpdated“). */
export const KO_UPDATED_EVENT = 'lpd-ko-updated'

type Assignment = NonNullable<KoAssignment['game']>

/** Satzstand „1 : 0“ in Spieler-Reihenfolge. */
export function legScore(players: string[], wins: { playerId: string; wins: number }[]): string {
  return players.map((id) => wins.find((w) => w.playerId === id)?.wins ?? 0).join(' : ')
}

/**
 * Zwischen den Spielen (Paket 5): Solange die Vorrunde läuft, kommt
 * „Neues Spiel“. Danach zeigt das Tablet entweder das freigegebene K.O.-Spiel
 * dieses Boards zum Starten (P5-08) oder „Nächste Runde wird vorbereitet …“
 * (P5-07). Ändert die Turnierleitung das freigegebene Spiel, erscheint kurz
 * „Geändert“.
 */
export function KoBoardScreen({
  eventId,
  clientDeviceId,
  boardId,
  boardNumber,
  branding,
  locked,
  onStarted,
  onChangeBoard,
  fallback,
}: {
  eventId: string
  clientDeviceId: string
  boardId: string
  boardNumber: number | null
  branding: EventBranding | null
  locked: boolean
  onStarted: (game: Game) => void
  onChangeBoard?: () => void
  /** „Neues Spiel“ der Vorrunde. */
  fallback: React.ReactNode
}) {
  const [assignment, setAssignment] = useState<KoAssignment | null>(null)
  const [changed, setChanged] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const signature = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      api
        .getKoAssignment(boardId)
        .then((a) => {
          if (cancelled) return
          const sig = a.game ? `${a.game.koGameId}|${a.game.players.map((p) => p.id).join(',')}|${a.game.legNumber}` : null
          // „Geändert“: dasselbe Spiel, aber andere Spieler (P5-07).
          if (signature.current && sig && signature.current.split('|')[0] === sig.split('|')[0] && signature.current !== sig) {
            setChanged(true)
            setTimeout(() => !cancelled && setChanged(false), 4000)
          }
          signature.current = sig
          setAssignment(a)
        })
        .catch(() => {})
    load()
    const interval = setInterval(load, 4000)
    window.addEventListener(KO_UPDATED_EVENT, load)
    return () => {
      cancelled = true
      clearInterval(interval)
      window.removeEventListener(KO_UPDATED_EVENT, load)
    }
  }, [boardId])

  if (assignment === null) return <div className="t-hint" style={{ margin: 'auto' }}>Lädt…</div>
  if (!assignment.finalStarted) return <>{fallback}</>

  const start = async (game: Assignment) => {
    setStarting(true)
    setError(null)
    try {
      onStarted(await api.startKoGame(eventId, clientDeviceId, game.koGameId))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStarting(false)
    }
  }

  const game = assignment.game

  return (
    <div style={{ flex: 1, boxSizing: 'border-box', padding: '14px 26px 24px', display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
      <TopBar eventId={eventId} branding={branding} />
      <div style={{ height: 56, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="t-title">{game ? 'K.O.-SPIEL' : 'K.O.-RUNDE'}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {onChangeBoard && (
            <button type="button" className="t-btn t-btn-neutral" style={{ height: 48, padding: '0 16px', fontSize: 22 }} disabled={locked} onClick={onChangeBoard}>
              BOARD WECHSELN
            </button>
          )}
          <span className="t-chrom" style={{ fontSize: 28 }}>
            BOARD {boardNumber ?? ''}
          </span>
        </div>
      </div>

      {!game ? (
        <div data-testid="ko-waiting" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, textAlign: 'center' }}>
          <div className="t-chrom" style={{ fontSize: 64, fontWeight: 900, fontStyle: 'italic', lineHeight: 1.05 }}>
            NÄCHSTE RUNDE
            <br />
            WIRD VORBEREITET …
          </div>
          <div style={{ fontSize: 30, fontWeight: 700, color: '#8f99a3' }}>Das nächste Spiel erscheint hier, sobald die Turnierleitung es freigibt.</div>
        </div>
      ) : (
        <>
          <div data-testid="ko-assignment" style={{ flex: 'none', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: game.isFinal ? 96 : 64, fontWeight: 900, fontStyle: 'italic', color: '#f4c52d', lineHeight: 1 }}>
              {game.isFinal ? 'FINAL' : game.roundName.toUpperCase()}
            </div>
            {(game.gameLabel || game.bestOf > 1) && (
              <div style={{ fontSize: 34, fontWeight: 800, color: '#c9cfd5' }}>
                {[game.gameLabel?.toUpperCase(), game.bestOf > 1 ? `BEST OF ${game.bestOf} · SATZ ${game.legNumber}` : null].filter(Boolean).join(' · ')}
              </div>
            )}
            {game.bestOf > 1 && game.legNumber > 1 && (
              <div style={{ fontSize: 40, fontWeight: 900, color: '#ffe07a' }}>{legScore(game.players.map((p) => p.id), game.legWins)}</div>
            )}
          </div>

          {changed && (
            <div data-testid="ko-changed" style={{ flex: 'none', textAlign: 'center', fontSize: 34, fontWeight: 900, color: '#1a1406', background: '#f4c52d', borderRadius: 12, padding: '8px 0' }}>
              GEÄNDERT
            </div>
          )}

          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center' }}>
            <span style={{ fontSize: 24, fontWeight: 800, color: '#c9cfd5' }}>WURFREIHENFOLGE</span>
            {game.players.map((p, i) => (
              <div
                key={p.id}
                data-testid="ko-player"
                style={{ height: 78, display: 'flex', alignItems: 'center', gap: 18, padding: '0 20px', borderRadius: 12, background: '#1b2128', border: '1px solid #39424b' }}
              >
                <span style={{ fontSize: 34, fontWeight: 900, color: '#f4c52d', width: 36 }}>{i + 1}</span>
                <span style={{ fontSize: 42, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.displayName}</span>
              </div>
            ))}
            {game.advance > 1 && <div className="t-hint">Die besten {game.advance} kommen weiter.</div>}
          </div>

          {error && <div style={{ color: '#ff8a8a', fontSize: 22, fontFamily: 'var(--lpd-font-text)', textAlign: 'center' }}>{error}</div>}
          {locked && <div className="t-hint">Wartet auf Verbindung…</div>}

          <button
            type="button"
            className="t-btn t-btn-gold"
            data-testid="ko-start"
            style={{ flex: 'none', height: 110, fontSize: 46 }}
            disabled={starting || locked}
            onClick={() => start(game)}
          >
            {starting ? 'WIRD GESTARTET…' : 'SPIEL STARTEN'}
          </button>
        </>
      )}
    </div>
  )
}
