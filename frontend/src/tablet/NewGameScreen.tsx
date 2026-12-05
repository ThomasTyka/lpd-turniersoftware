import { useEffect, useState } from 'react'
import { api, type EventBranding, type Game, type PairingPlayer, type PairingRoster } from '../api'
import { retryUntilSuccess } from '../realtime'
import { TopBar } from './TabletParts'

const MAX_PLAYERS = 10

function shuffle<T>(items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Neues Spiel (P2-06, P2-07): oben die Wurfreihenfolge (nummeriert, ✕ zum
 * Entfernen, max. 10), darunter Suche und Teilnehmerliste. Antippen =
 * hinzufügen, die Reihenfolge des Antippens ist die Wurfreihenfolge.
 * Ausgegraut: schon gewählt oder spielt gerade an einem anderen Board.
 * Spielart und Runden legt nur die Turnierleitung fest (E-02).
 */
export function NewGameScreen({
  eventId,
  boardId,
  boardNumber,
  branding,
  locked,
  onStarted,
  onChangeBoard,
}: {
  eventId: string
  boardId: string
  boardNumber: number | null
  branding: EventBranding | null
  /** Offline oder Würfe warten noch (E-19): kein neues Spiel starten. */
  locked: boolean
  onStarted: (game: Game) => void
  /** „Board wechseln“ – nur hier, also nur zwischen den Spielen (P1-31). */
  onChangeBoard?: () => void
}) {
  const [roster, setRoster] = useState<PairingRoster | null>(null)
  const [lastPlayers, setLastPlayers] = useState<PairingPlayer[]>([])
  const [playing, setPlaying] = useState<Map<string, number>>(new Map())
  const [order, setOrder] = useState<PairingPlayer[]>([])
  const [search, setSearch] = useState('')
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const loadRoster = () =>
      retryUntilSuccess(() => api.getPairingRoster(eventId), () => cancelled).then((r) => {
        if (!cancelled && r) setRoster(r)
      })
    loadRoster()
    retryUntilSuccess(() => api.getLastPlayers(boardId), () => cancelled).then((l) => {
      if (!cancelled && l) setLastPlayers(l)
    })
    // Belegung und Nachrücker aktuell halten, solange der Bildschirm offen ist.
    const loadPlaying = () =>
      api
        .getPlayingPlayers(eventId)
        .then((list) => {
          if (!cancelled) setPlaying(new Map(list.filter((p) => p.boardId !== boardId).map((p) => [p.playerId, p.boardNumber])))
        })
        .catch(() => {})
    loadPlaying()
    const interval = setInterval(() => {
      loadPlaying()
      api.getPairingRoster(eventId).then((r) => !cancelled && setRoster(r)).catch(() => {})
    }, 4000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [eventId, boardId])

  // Wer inzwischen an einem anderen Board spielt, fliegt aus der Auswahl.
  useEffect(() => {
    setOrder((prev) => (prev.some((p) => playing.has(p.id)) ? prev.filter((p) => !playing.has(p.id)) : prev))
  }, [playing])

  const players = [...(roster?.players ?? [])].sort((a, b) => a.displayName.localeCompare(b.displayName, 'de'))
  const term = search.trim().toLowerCase()
  const shown = term.length >= 2 ? players.filter((p) => p.displayName.toLowerCase().includes(term)) : players
  const selectedIds = new Set(order.map((p) => p.id))
  const sameAvailable = lastPlayers.filter((p) => !playing.has(p.id))

  const add = (p: PairingPlayer) => {
    if (selectedIds.has(p.id) || playing.has(p.id) || order.length >= MAX_PLAYERS) return
    setOrder([...order, p])
  }

  const start = async () => {
    if (!roster?.tournamentId || order.length === 0) return
    setStarting(true)
    setError(null)
    try {
      onStarted(await api.createGame(roster.tournamentId, boardId, order.map((p) => p.id)))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStarting(false)
    }
  }

  return (
    <div style={{ flex: 1, boxSizing: 'border-box', padding: '14px 26px 24px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <TopBar eventId={eventId} branding={branding} />
      <div style={{ height: 56, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="t-title">NEUES SPIEL</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {onChangeBoard && (
            <button
              type="button"
              className="t-btn t-btn-neutral"
              data-testid="change-board"
              style={{ height: 48, padding: '0 16px', fontSize: 22 }}
              disabled={locked}
              onClick={onChangeBoard}
            >
              BOARD WECHSELN
            </button>
          )}
          <span className="t-chrom" style={{ fontSize: 28 }}>
            BOARD {boardNumber ?? ''}
          </span>
        </div>
      </div>

      {sameAvailable.length > 0 && (
        <button
          type="button"
          className="t-btn"
          data-testid="same-players"
          onClick={() => setOrder(shuffle(sameAvailable).slice(0, MAX_PLAYERS))}
          style={{ flex: 'none', height: 76, borderRadius: 14, border: '2px solid #f4c52d', background: 'rgba(244,197,45,.10)', color: '#f4c52d', fontSize: 32, gap: 14 }}
        >
          ⇄&nbsp; GLEICHE SPIELER · NEU GEMISCHT ({sameAvailable.length})
        </button>
      )}

      <div style={{ flex: 'none', borderRadius: 14, background: '#101418', border: '2px solid #2a3138', padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 4px 8px' }}>
          <span style={{ fontSize: 24, fontWeight: 800, color: '#c9cfd5' }}>WURFREIHENFOLGE</span>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#8f99a3' }}>
            {order.length} von max. {MAX_PLAYERS}
          </span>
        </div>
        <div style={{ height: 290, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gridTemplateRows: 'repeat(5,minmax(0,1fr))', gridAutoFlow: 'column', gap: 8 }}>
          {order.map((p, i) => (
            <div key={p.id} data-testid="order-row" style={{ display: 'grid', gridTemplateColumns: '40px minmax(0,1fr) 54px', alignItems: 'center', gap: 6, paddingLeft: 10, borderRadius: 10, background: '#1b2128', border: '1px solid #39424b' }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: '#f4c52d' }}>{i + 1}</span>
              <span style={{ fontSize: 27, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.displayName}</span>
              <button
                type="button"
                aria-label={`${p.displayName} entfernen`}
                onClick={() => setOrder(order.filter((o) => o.id !== p.id))}
                style={{ height: '100%', border: 0, borderLeft: '1px solid #39424b', borderRadius: '0 10px 10px 0', background: '#2a1618', color: '#ffb3b3', fontSize: 26, fontWeight: 900, cursor: 'pointer', fontFamily: 'var(--lpd-font)' }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <label style={{ flex: 'none', height: 70, display: 'flex', alignItems: 'center', gap: 12, padding: '0 18px', borderRadius: 12, background: '#05070a', border: '2px solid #39424b', boxSizing: 'border-box' }}>
        <span style={{ fontSize: 30, color: '#8f99a3' }}>⌕</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name suchen …"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '#f3f5f7', fontFamily: 'var(--lpd-font)', fontSize: 30, fontWeight: 700 }}
        />
        {search && (
          <button type="button" onClick={() => setSearch('')} aria-label="Suche leeren" style={{ border: 0, background: 'transparent', color: '#8f99a3', fontSize: 30, cursor: 'pointer' }}>
            ✕
          </button>
        )}
      </label>

      <div className="t-scroll" style={{ flex: 1, minHeight: 0, borderRadius: 12, border: '1px solid #2a3138', background: '#0b0e12' }}>
        {!roster && <div className="t-hint" style={{ padding: 20 }}>Lädt…</div>}
        {roster && !roster.tournamentId && (
          <div className="t-hint" style={{ padding: 20, color: '#ffe07a' }}>
            Für dieses Event ist noch kein Turnier angelegt – bitte Turnierleitung.
          </div>
        )}
        {roster && shown.length === 0 && <div className="t-hint" style={{ padding: 20 }}>Kein Spieler gefunden. Neue Spieler legt die Turnierleitung an.</div>}
        {shown.map((p) => {
          const chosen = selectedIds.has(p.id)
          const board = playing.get(p.id)
          const grey = chosen || board !== undefined
          return (
            <button
              key={p.id}
              type="button"
              data-testid="roster-row"
              disabled={grey || order.length >= MAX_PLAYERS}
              onClick={() => add(p)}
              style={{
                width: '100%',
                height: 64,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 18px',
                border: 0,
                borderBottom: '1px solid #1d232a',
                background: 'transparent',
                color: '#f3f5f7',
                opacity: grey ? 0.38 : 1,
                fontFamily: 'var(--lpd-font)',
                cursor: grey ? 'default' : 'pointer',
              }}
            >
              <span style={{ fontSize: 30, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.displayName}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: chosen ? '#f4c52d' : '#8f99a3' }}>{chosen ? 'gewählt' : board !== undefined ? `spielt an Board ${board}` : ''}</span>
            </button>
          )
        })}
      </div>

      {error && <div style={{ color: '#ff8a8a', fontSize: 22, fontFamily: 'var(--lpd-font-text)', textAlign: 'center' }}>{error}</div>}
      {locked && <div className="t-hint">Wartet auf Verbindung…</div>}

      <button
        type="button"
        className="t-btn t-btn-gold"
        style={{ flex: 'none', height: 110, fontSize: 46 }}
        disabled={starting || locked || order.length === 0 || !roster?.tournamentId}
        onClick={start}
      >
        {starting ? 'WIRD GESTARTET…' : 'SPIEL STARTEN'}
      </button>
    </div>
  )
}
