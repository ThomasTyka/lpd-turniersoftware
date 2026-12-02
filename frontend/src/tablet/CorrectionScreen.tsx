import { useState } from 'react'
import type { EventBranding, Game } from '../api'
import { Numpad, TopBar, useNumpad } from './TabletParts'

interface HistoryRow {
  playerId: string
  playerName: string
  roundIndex: number
  score: number
  edited: boolean
}

/**
 * Alle Würfe, neueste oben (P2-09). Gespielt wird reihum in fester
 * Wurfreihenfolge – die zeitliche Reihenfolge ist also Runde für Runde,
 * innerhalb der Runde in Wurfreihenfolge. Umgedreht ergibt das „neueste oben“.
 */
function history(game: Game): HistoryRow[] {
  const rows: HistoryRow[] = []
  const maxRounds = Math.max(0, ...game.entries.map((e) => e.roundScores.length))
  for (let r = 0; r < maxRounds; r++) {
    for (const e of game.entries) {
      if (r < e.roundScores.length) {
        rows.push({ playerId: e.playerId, playerName: e.playerName, roundIndex: r, score: e.roundScores[r], edited: e.editedRounds?.includes(r) ?? false })
      }
    }
  }
  return rows.reverse()
}

export function CorrectionScreen({
  game,
  eventId,
  branding,
  onEdit,
  onDone,
}: {
  game: Game
  eventId: string
  branding: EventBranding | null
  onEdit: (playerId: string, roundIndex: number, score: number) => Promise<void>
  onDone: () => void
}) {
  const rows = history(game)
  const [selected, setSelected] = useState<{ playerId: string; roundIndex: number } | null>(null)
  const pad = useNumpad(180)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sel = selected ? rows.find((r) => r.playerId === selected.playerId && r.roundIndex === selected.roundIndex) : undefined

  const apply = async () => {
    if (!sel || pad.value === '') return
    setSaving(true)
    setError(null)
    try {
      await onEdit(sel.playerId, sel.roundIndex, Number(pad.value))
      pad.setValue('')
      setSelected(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const grid = '70px minmax(0,1fr) 100px 110px'
  return (
    <div style={{ flex: 1, boxSizing: 'border-box', padding: '14px 26px 24px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <TopBar eventId={eventId} branding={branding} />
      <div style={{ height: 56, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="t-title" style={{ color: '#f4c52d' }}>
          KORRIGIEREN
        </span>
        <span style={{ fontSize: 24, fontWeight: 700, color: '#c9cfd5' }}>Eintrag antippen · neue Zahl · Übernehmen</span>
      </div>

      <div style={{ flex: 'none', borderRadius: '12px 12px 0 0', background: '#1b2128', border: '1px solid #39424b', borderBottom: '2px solid #f4c52d', marginBottom: -12 }}>
        <div style={{ height: 46, display: 'grid', gridTemplateColumns: grid, gap: 10, alignItems: 'center', padding: '0 18px', fontSize: 24, fontWeight: 800, color: '#c9cfd5' }}>
          <span>RUNDE</span>
          <span>SPIELER</span>
          <span />
          <span style={{ textAlign: 'right' }}>WURF</span>
        </div>
        <div style={{ height: 34, display: 'flex', alignItems: 'center', padding: '0 18px', fontSize: 22, fontWeight: 700, color: '#f4c52d', borderTop: '1px solid #2a3138' }}>
          ↑ Neuester Wurf oben · nach unten immer weiter zurück
        </div>
      </div>

      <div className="t-scroll" style={{ flex: 1, minHeight: 0, borderRadius: '0 0 12px 12px', border: '1px solid #2a3138', borderTop: 'none', background: '#0b0e12' }}>
        {rows.length === 0 && <div className="t-hint" style={{ padding: 24 }}>Noch keine Würfe.</div>}
        {rows.map((r, i) => {
          const isSel = sel?.playerId === r.playerId && sel.roundIndex === r.roundIndex
          return (
            <button
              key={`${r.playerId}-${r.roundIndex}`}
              type="button"
              data-testid="history-row"
              onClick={() => {
                setSelected({ playerId: r.playerId, roundIndex: r.roundIndex })
                pad.setValue('')
                setError(null)
              }}
              style={{
                width: '100%',
                height: 62,
                display: 'grid',
                gridTemplateColumns: grid,
                gap: 10,
                alignItems: 'center',
                padding: '0 18px',
                border: 0,
                borderBottom: '1px solid #1d232a',
                background: isSel ? 'linear-gradient(90deg,rgba(244,197,45,.28),rgba(244,197,45,.06))' : 'transparent',
                color: '#f3f5f7',
                fontFamily: 'var(--lpd-font)',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <span style={{ fontSize: 24, fontWeight: 700, color: '#8f99a3' }}>R{r.roundIndex + 1}</span>
              <span style={{ fontSize: 32, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.playerName}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#f4c52d' }}>{r.edited ? 'geändert' : i === 0 ? 'letzter' : ''}</span>
              <span style={{ fontSize: 40, fontWeight: 900, textAlign: 'right' }}>{r.score}</span>
            </button>
          )
        })}
      </div>

      {error && <div style={{ color: '#ff8a8a', fontSize: 22, fontFamily: 'var(--lpd-font-text)', textAlign: 'center' }}>{error}</div>}

      <div className="t-inline">
        <button type="button" className="t-btn t-btn-neutral" style={{ width: 150, fontSize: 30 }} onClick={onDone}>
          FERTIG
        </button>
        <div className={`t-anz${sel ? ' gold' : ''}`}>
          <span className="t-anz-label">{sel ? `${sel.playerName} · R${sel.roundIndex + 1}` : 'Eintrag wählen'}</span>
          <span className="t-anz-value" style={{ color: '#ffe07a' }}>
            {sel ? (pad.value === '' ? sel.score : pad.value) : ''}
          </span>
        </div>
        <button type="button" className="t-btn t-btn-gold" style={{ width: 250, fontSize: 36 }} disabled={!sel || pad.value === '' || saving} onClick={apply}>
          ÜBERNEHMEN
        </button>
      </div>
      <Numpad onPress={pad.press} height={330} />
    </div>
  )
}
