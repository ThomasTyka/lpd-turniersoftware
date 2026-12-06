import { useState } from 'react'
import type { EventBranding, Game } from '../api'
import { valueOf } from './GameScreen'
import { TopBar } from './TabletParts'

/**
 * Siegerehrung nach dem letzten Wurf (P2-12, P2-13): baut sich von unten
 * auf (letzter Platz zuerst), der Sieger zuletzt, gold und größer. Darunter
 * nur „Nochmal korrigieren“ und „Spiel beenden“ – kein Abbruch.
 */
export function CeremonyScreen({
  game,
  eventId,
  branding,
  locked,
  queuedCount,
  onCorrect,
  onClose,
}: {
  game: Game
  eventId: string
  branding: EventBranding | null
  /** Offline oder Würfe warten noch (E-19): „Spiel beenden“ wartet. */
  locked: boolean
  queuedCount: number
  onCorrect: () => void
  onClose: () => Promise<void>
}) {
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Paket 5: im K.O. gilt der Endstand des Servers (Punkte, dann Shootout,
  // dann Vorrunden-Platz); 🏆 hinter allen, die weiterkommen (P5-13).
  const ko = game.ko
  const order = ko && ko.bestOf === 1 && ko.result.length > 0 ? ko.result : null
  const standings = [...game.entries].sort((a, b) => {
    if (order) return order.indexOf(a.playerId) - order.indexOf(b.playerId)
    const byValue = game.mode === 'X01' ? valueOf(game, a) - valueOf(game, b) : valueOf(game, b) - valueOf(game, a)
    if (byValue !== 0) return byValue
    // Gleichstand: das Shootout entscheidet.
    const sa = a.shootoutScores ?? []
    const sb = b.shootoutScores ?? []
    for (let i = 0; i < Math.max(sa.length, sb.length); i++) {
      const d = (sb[i] ?? -1) - (sa[i] ?? -1)
      if (d !== 0) return d
    }
    return 0
  })
  const trophies = ko ? (ko.bestOf > 1 ? 1 : ko.advance) : 1
  const n = standings.length
  const delayFor = (place: number) => (n - place) * 380

  const close = async () => {
    setClosing(true)
    setError(null)
    try {
      await onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setClosing(false)
    }
  }

  return (
    <div style={{ flex: 1, boxSizing: 'border-box', padding: '14px 26px 24px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <TopBar eventId={eventId} branding={branding} />
      <div
        style={{
          height: 80,
          flex: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 64,
          fontWeight: 900,
          fontStyle: 'italic',
          color: 'transparent',
          WebkitTextFillColor: 'transparent',
          background: 'linear-gradient(180deg,#fff3b0 0%,#f4c52d 45%,#a97c0c 60%,#f7d55a 75%,#c79513 100%)',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
        }}
      >
        SIEGEREHRUNG
      </div>

      <div className="t-scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', borderTop: '2px solid #2f8a3b' }}>
        {standings.map((e, i) => {
          const winner = i === 0
          const rowH = winner ? 110 : n > 7 ? 64 : 80
          return (
            <div
              key={e.playerId}
              data-testid="ceremony-row"
              className="t-rise"
              style={{
                animationDelay: `${delayFor(i)}ms`,
                height: rowH,
                flex: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '0 18px',
                borderBottom: '1px solid #1d232a',
                background: winner ? 'linear-gradient(90deg,rgba(244,197,45,.30),rgba(244,197,45,.06))' : undefined,
              }}
            >
              <span style={{ width: 60, fontSize: winner ? 52 : 36, fontWeight: 900, color: winner ? '#f4c52d' : '#8f99a3' }}>{i + 1}.</span>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: winner ? 56 : 40, fontWeight: winner ? 900 : 700, color: winner ? '#ffe07a' : '#f3f5f7' }}>
                {e.playerName}
                {i < trophies ? ' 🏆' : ''}
              </span>
              <span style={{ fontSize: winner ? 56 : 40, fontWeight: 900, color: winner ? '#ffe07a' : '#f3f5f7' }}>{valueOf(game, e)}</span>
            </div>
          )
        })}
      </div>

      {error && <div style={{ color: '#ff8a8a', fontSize: 22, fontFamily: 'var(--lpd-font-text)', textAlign: 'center' }}>{error}</div>}
      {locked && (
        <div data-testid="finish-waiting" className="t-hint" style={{ color: '#c9cfd5' }}>
          {queuedCount > 0 ? `Wartet auf Verbindung – ${queuedCount} ${queuedCount === 1 ? 'Wurf wird' : 'Würfe werden'} noch gesendet.` : 'Wartet auf Verbindung…'}
        </div>
      )}

      <div style={{ height: 190, flex: 'none', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <button type="button" className="t-btn t-btn-neutral" style={{ fontSize: 40 }} disabled={locked} onClick={onCorrect}>
          NOCHMAL
          <br />
          KORRIGIEREN
        </button>
        <button type="button" className="t-btn t-btn-gold" style={{ fontSize: 46 }} disabled={locked || closing} onClick={close}>
          SPIEL
          <br />
          BEENDEN
        </button>
      </div>
    </div>
  )
}
