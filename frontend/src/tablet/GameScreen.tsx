import { useEffect, useState } from 'react'
import type { EventBranding, Game, GameEntry } from '../api'
import { legScore } from './KoScreens'
import { CheckIcon, CustomerLogo, LpdLogo, Numpad, useNumpad } from './TabletParts'

const LONG_PRESS_MS = 1500

/** Punkte, die in Liste und Box stehen: Highscore = Summe, X01 = Rest. */
export function valueOf(game: Game, entry: GameEntry): number {
  return game.mode === 'X01' ? (entry.remaining ?? 0) : entry.total
}

interface Reveal {
  key: string
  playerId: string
  delta: number
  /** Punkte des Werfers vor und nach dem Wurf – nur dazwischen wird gezählt. */
  from: number
  to: number
}

/**
 * Zählt nur während eines „+Wurf“ von `reveal.from` auf `reveal.to` hoch
 * (ca. 0,8 s, P2-08). Ohne eigenen Wurf – Spielerwechsel, Korrektur – gibt
 * es kein Zählen: dann `null`, und die Box zeigt den Stand direkt.
 */
function useRevealCount(reveal: Reveal | null, durationMs = 800): number | null {
  // Wert gehört immer zu genau einem „+Wurf“ (key) – ein Wert aus dem
  // vorigen Wurf wird nie angezeigt, auch nicht für einen Frame.
  const [shown, setShown] = useState<{ key: string; value: number } | null>(null)
  useEffect(() => {
    if (!reveal) return
    const { key, from, to } = reveal
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const p = Math.min((now - start) / durationMs, 1)
      const eased = 1 - (1 - p) * (1 - p)
      setShown({ key, value: Math.round(from + (to - from) * eased) })
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [reveal, durationMs])
  if (!reveal) return null
  return shown?.key === reveal.key ? shown.value : reveal.from
}

/**
 * Nach jedem Wurf: kurz der Werfer mit „+Wurf“ und hochzählenden Punkten,
 * dann automatisch der nächste Spieler (P2-08). Korrekturen (gleiche Zahl
 * an Aufnahmen) lösen nichts aus und beenden ein laufendes „+Wurf“ nicht.
 * Hier sitzt später auch der Clip ab 100 (P2-20, P2-17) – er kommt, wenn
 * die Videodateien da sind.
 *
 * Der Vergleich mit dem vorigen Stand läuft schon beim Rendern (nicht erst
 * im Effekt): Sonst stünde für einen Frame der nächste Spieler in der Box,
 * bevor der Werfer zurückkommt – das sähe wie ein doppelter Wechsel aus.
 */
function useThrowReveal(game: Game): Reveal | null {
  const [prev, setPrev] = useState(game)
  const [reveal, setReveal] = useState<Reveal | null>(null)

  if (prev !== game) {
    setPrev(game)
    if (prev.id !== game.id) {
      setReveal(null)
    } else {
      // Auch eine Shootout-Aufnahme (P5-09) zeigt kurz „+Wurf“ – die Summe bleibt dabei gleich.
      const count = (e: GameEntry) => e.roundScores.length + (e.shootoutScores?.length ?? 0)
      const thrower = game.entries.find((e) => {
        const before = prev.entries.find((p) => p.playerId === e.playerId)
        return before && count(e) > count(before)
      })
      const before = thrower && prev.entries.find((p) => p.playerId === thrower.playerId)
      if (thrower && before) {
        const shoot = (thrower.shootoutScores?.length ?? 0) > (before.shootoutScores?.length ?? 0)
        setReveal({
          key: `${thrower.playerId}-${count(thrower)}`,
          playerId: thrower.playerId,
          delta: shoot ? thrower.shootoutScores[thrower.shootoutScores.length - 1] : thrower.roundScores[thrower.roundScores.length - 1],
          from: valueOf(prev, before),
          to: valueOf(game, thrower),
        })
      }
    }
  }

  useEffect(() => {
    if (!reveal) return
    const t = setTimeout(() => setReveal(null), 1600)
    return () => clearTimeout(t)
  }, [reveal])

  return reveal
}

/** Höhe des oberen Bereichs (Kopf, Punkte-Box, Spielerliste) – Entscheidung 02.12.2026: 831 px statt 744 px. */
const TOP_HEIGHT = 831

/**
 * Zeilenmaße der Spielerliste (P2-04, Entscheidung 02.12.2026): 6 Spieler
 * 91/50 px, 10 Spieler 65/36 px, Zwischenwerte entsprechend, nie zwei Spalten.
 * Abgezogen werden Innenabstand, Kopfzeile(n), Punkte-Box samt Rand und
 * Abstand (Rand zählt mit, siehe .t-box) und die Linie über der Liste.
 */
function rowMetrics(count: number, compact: boolean) {
  const listHeight = compact ? TOP_HEIGHT - 28 - 56 - 94 - 2 : TOP_HEIGHT - 36 - 48 - 52 - 144 - 2
  const row = Math.min(91, listHeight / Math.max(count, 1))
  return { row, name: Math.round(row * 0.55), num: Math.round(row * 0.44) }
}

export function GameScreen({
  game,
  eventId,
  branding,
  boardNumber,
  pendingPlayerIds,
  correctionsLocked,
  onSubmit,
  onCorrect,
  onAbort,
}: {
  game: Game
  eventId: string
  branding: EventBranding | null
  boardNumber: number | null
  pendingPlayerIds: Set<string>
  correctionsLocked: boolean
  onSubmit: (playerId: string, score: number) => void
  onCorrect: () => void
  onAbort: () => Promise<void>
}) {
  const current = game.entries.find((e) => e.playerId === game.currentTurnPlayerId) ?? null
  const reveal = useThrowReveal(game)
  const shownEntry = (reveal && game.entries.find((e) => e.playerId === reveal.playerId)) || current
  const counting = useRevealCount(reveal)
  const shownValue = counting ?? (shownEntry ? valueOf(game, shownEntry) : 0)
  // Wechselt der angezeigte Spieler, blenden Name und Zahl neu ein (0,3 s, kein Zählen).
  const swapKey = shownEntry?.playerId ?? 'none'
  const maxInput = game.mode === 'X01' ? Math.min(180, current?.remaining ?? 180) : 180
  const pad = useNumpad(maxInput)

  const compact = game.entries.length >= 8
  const m = rowMetrics(game.entries.length, compact)
  const round = current ? current.roundScores.length + 1 : null
  const shootout = game.shootoutNumber > 0
  const ko = game.ko
  const legLabel = ko && ko.bestOf > 1 ? `SATZ ${ko.legNumber} · ${legScore(game.entries.map((e) => e.playerId), ko.legWins)} · ` : ''
  const roundLabel = shootout
    ? `SHOOTOUT${game.shootoutNumber > 1 ? ` ${game.shootoutNumber}` : ''}`
    : legLabel +
      (game.rounds
        ? `${compact ? 'R ' : 'RUNDE '}${Math.min(round ?? game.rounds, game.rounds)}${compact ? '/' : ' / '}${game.rounds}`
        : round
          ? `RUNDE ${round}`
          : '')
  // K.O. (Paket 5): Runde und Spiel statt nur der Boardnummer, im Finale groß „FINAL“.
  const placeLabel = ko ? (ko.isFinal ? 'FINAL' : [ko.roundName.toUpperCase(), ko.gameLabel?.toUpperCase()].filter(Boolean).join(' · ')) : `BOARD ${boardNumber ?? ''}`
  const roundColor = shootout ? '#ff8a8a' : '#c9cfd5'

  const submit = () => {
    if (pad.value === '' || !current) return
    onSubmit(current.playerId, Number(pad.value))
    pad.setValue('')
  }

  // P2-11: langer Druck (1,5 s) aufs LPD-Logo, Logo füllt sich rot, dann die Abfrage.
  const [pressStart, setPressStart] = useState<number | null>(null)
  const [pressProgress, setPressProgress] = useState(0)
  const [askAbort, setAskAbort] = useState(false)
  const [aborting, setAborting] = useState(false)
  const [abortError, setAbortError] = useState<string | null>(null)
  useEffect(() => {
    if (pressStart === null) return
    let raf = 0
    const step = (now: number) => {
      const p = Math.min((now - pressStart) / LONG_PRESS_MS, 1)
      setPressProgress(p)
      if (p >= 1) {
        setPressStart(null)
        setPressProgress(0)
        setAskAbort(true)
        return
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [pressStart])
  const endPress = () => {
    setPressStart(null)
    setPressProgress(0)
  }

  const lpd = (
    <div
      className="t-lpd"
      data-testid="lpd-logo-abort"
      style={{ height: 44, borderRadius: 8, overflow: 'hidden', cursor: 'pointer', touchAction: 'none' }}
      onPointerDown={() => !correctionsLocked && setPressStart(performance.now())}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
      onContextMenu={(e) => e.preventDefault()}
    >
      <LpdLogo />
      {pressProgress > 0 && <div className="t-abort-fill" style={{ transform: `scaleY(${pressProgress})` }} />}
    </div>
  )

  return (
    <>
      <section style={{ height: TOP_HEIGHT, flex: 'none', boxSizing: 'border-box', padding: compact ? '14px 24px' : '18px 24px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {compact ? (
          <div style={{ height: 56, flex: 'none', display: 'grid', gridTemplateColumns: '110px auto minmax(0,1fr) 96px', gap: 12, alignItems: 'center' }}>
            <CustomerLogo eventId={eventId} branding={branding} />
            <div style={{ display: 'flex', gap: 10, fontSize: 24, fontWeight: 800, fontStyle: 'italic' }}>
              <span className="t-chrom">{placeLabel}</span>
              <span style={{ color: roundColor }} data-testid="round-label">{roundLabel}</span>
            </div>
            <div data-testid="active-player" style={{ fontSize: 38, fontWeight: 800, color: '#f4c52d', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'center' }}>
              <span key={swapKey} className="t-swap">
                {shownEntry?.playerName}
              </span>
            </div>
            {lpd}
          </div>
        ) : (
          <>
            <div style={{ height: 48, flex: 'none', display: 'grid', gridTemplateColumns: '140px minmax(0,1fr) 120px', gap: 14, alignItems: 'center' }}>
              <CustomerLogo eventId={eventId} branding={branding} />
              <div style={{ display: 'flex', justifyContent: 'center', gap: 16, fontSize: 26, fontWeight: 800, fontStyle: 'italic' }}>
                <span className="t-chrom" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{placeLabel}</span>
                <span style={{ color: roundColor, whiteSpace: 'nowrap' }} data-testid="round-label">{roundLabel}</span>
              </div>
              {lpd}
            </div>
            <div data-testid="active-player" style={{ height: 52, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, fontWeight: 800, color: '#ffe07a', whiteSpace: 'nowrap', overflow: 'hidden' }}>
              <span key={swapKey} className="t-swap">
                {shownEntry?.playerName}
              </span>
            </div>
          </>
        )}

        <div className="t-box" data-testid="score-box" style={compact ? { height: 84, margin: '2px 90px 8px' } : { height: 130, margin: '4px 60px 10px' }}>
          <span key={swapKey} className="t-box-value t-swap" data-testid="score-box-value" style={{ fontSize: compact ? 66 : 104 }}>
            {shownValue}
          </span>
          {reveal && (
            <span key={reveal.key} className="t-plus" style={{ fontSize: compact ? 34 : 44 }}>
              +{reveal.delta}
            </span>
          )}
        </div>

        <div className="t-list">
          {game.entries.map((entry, i) => {
            const dran = entry.playerId === game.currentTurnPlayerId
            const outOfShootout = shootout && !game.shootoutPlayerIds.includes(entry.playerId)
            return (
              <div
                key={entry.playerId}
                data-testid="player-row"
                data-player={entry.playerName}
                data-active={dran ? 'true' : 'false'}
                data-total={valueOf(game, entry)}
                className={`t-row${dran ? ' dran' : i % 2 === 1 ? ' odd' : ''}`}
                style={{ height: m.row, opacity: outOfShootout ? 0.4 : 1 }}
              >
                <span className="t-n" style={{ width: m.num + 16, fontSize: m.num }}>
                  {i + 1}
                </span>
                <span className="t-nm" style={{ fontSize: m.name }}>
                  {entry.playerName}
                </span>
                {pendingPlayerIds.has(entry.playerId) && (
                  <span data-testid="pending-mark" title="Noch nicht beim Server" style={{ fontSize: m.num * 0.8, opacity: 0.7 }}>
                    ⏳
                  </span>
                )}
                {(entry.shootoutScores?.length ?? 0) > 0 && (
                  <span data-testid="shootout-scores" style={{ fontSize: m.num * 0.8, fontWeight: 800, color: dran ? '#14110a' : '#ff8a8a', marginRight: 10 }}>
                    SO {entry.shootoutScores.join(' / ')}
                  </span>
                )}
                <span className="t-pts" style={{ fontSize: m.name }}>
                  {valueOf(game, entry)}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="t-input">
        {correctionsLocked && (
          <div data-testid="correction-locked" className="t-hint" style={{ position: 'absolute', top: -34, left: 0, right: 0, fontSize: 18, color: '#c9cfd5' }}>
            Korrektur erst wieder mit Verbindung
          </div>
        )}
        <div className="t-inline">
          <button type="button" className="t-btn t-btn-neutral" style={{ width: 150, fontSize: 24 }} disabled={correctionsLocked} onClick={onCorrect}>
            KORRIGIEREN
          </button>
          <div className="t-anz">
            <span className="t-anz-label">Punkte</span>
            <span className="t-anz-value" data-testid="score-input" style={{ color: pad.value === '' ? '#5a626b' : '#fff' }}>
              {pad.value === '' ? '–' : pad.value}
            </span>
          </div>
          <button type="button" className="t-btn t-btn-gold t-btn-enter" aria-label="Wurf eintragen" style={{ width: 250, fontSize: 38, letterSpacing: '.03em' }} disabled={pad.value === '' || !current} onClick={submit}>
            <CheckIcon />
            EINTRAGEN
          </button>
        </div>
        {/* Entscheidung 02.12.2026 (P2-03): 300 px hoch (Tasten ca. 93 px), Ziffern 48 px */}
        <Numpad onPress={pad.press} height={300} fontSize={48} />
      </section>

      {askAbort && (
        <div className="t-overlay">
          <div className="t-modal">
            <div style={{ fontSize: 56, fontWeight: 900, fontStyle: 'italic', color: '#ff8a8a' }}>SPIEL ABBRECHEN?</div>
            <div style={{ fontSize: 26, fontWeight: 600, color: '#d7dce1', lineHeight: 1.25, fontFamily: 'var(--lpd-font-text)' }}>
              Das Spiel wird komplett gelöscht. Nichts geht in die Rangliste, alle Spieler sind sofort wieder frei.
              <br />
              <br />
              Mit „Gleiche Spieler“ startet ihr neu.
            </div>
            {abortError && <div style={{ color: '#ff8a8a', fontSize: 22, fontFamily: 'var(--lpd-font-text)' }}>{abortError}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 10 }}>
              <button type="button" className="t-btn t-btn-gold" style={{ height: 110, fontSize: 38 }} onClick={() => setAskAbort(false)}>
                WEITER-
                <br />
                SPIELEN
              </button>
              <button
                type="button"
                className="t-btn t-btn-red"
                style={{ height: 110, fontSize: 38 }}
                disabled={aborting}
                onClick={async () => {
                  setAborting(true)
                  setAbortError(null)
                  try {
                    await onAbort()
                  } catch (err) {
                    setAbortError(err instanceof Error ? err.message : String(err))
                    setAborting(false)
                  }
                }}
              >
                SPIEL
                <br />
                ABBRECHEN
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
