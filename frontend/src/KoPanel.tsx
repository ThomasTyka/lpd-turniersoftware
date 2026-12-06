import { useEffect, useMemo, useState } from 'react'
import { api, type EventDetail, type KoGame, type KoRound, type KoState, type KoSubstitute, type Tournament } from './api'
import { createLiveConnection } from './realtime'
import { BORDER, DANGER, SURFACE_2, TEXT_FAINT, TEXT_MUTED, WARNING, panelHeadStyle, panelStyle } from './theme'

const GOLD = '#f4c52d'

// ---------------------------------------------------------------------------
// Vorschau (gleiche Regeln wie KoPlanner auf dem Server)
// ---------------------------------------------------------------------------

interface PreviewRound {
  players: number
  games: number
  advance: number
  sizes: number[]
}

function gameSizes(players: number, games: number): number[] {
  return Array.from({ length: games }, (_, i) => Math.floor(players / games) + (i < players % games ? 1 : 0))
}

function previewRounds(finalPlayers: number, games: number, advance: number): PreviewRound[] {
  const rounds: PreviewRound[] = [{ players: finalPlayers, games, advance, sizes: gameSizes(finalPlayers, games) }]
  let p = games * advance
  while (p > 1) {
    const g = p % 2 === 0 ? p / 2 : p <= 5 ? 1 : Math.floor(p / 2)
    rounds.push({ players: p, games: g, advance: 1, sizes: gameSizes(p, g) })
    p = g
  }
  return rounds
}

function heatSizes(games: number, boards: number): number[] {
  if (boards <= 0 || games <= boards) return [games]
  const heats = Math.ceil(games / boards)
  return Array.from({ length: heats }, (_, i) => Math.floor(games / heats) + (i < games % heats ? 1 : 0))
}

function autoName(players: number, last: boolean) {
  if (last) return 'Final'
  if (players === 4) return 'Semi-Final'
  if (players === 8) return 'Quarter-Final'
  return `Round of ${players}`
}

function describeSizes(sizes: number[]) {
  const min = Math.min(...sizes)
  const max = Math.max(...sizes)
  if (max === 2 && min === 2) return '1 gegen 1'
  return min === max ? `à ${min} Spieler` : `à ${min}–${max} Spieler`
}

/** P6-10: Kunden-PDF in neuem Fenster öffnen, der Druckdialog kommt von selbst („Als PDF speichern“). */
export function openReport(eventId: string) {
  window.open(`${window.location.origin}/?bericht=${eventId}&print=1`, '_blank')
}

// ---------------------------------------------------------------------------

/**
 * Paket 5 – K.O.-Runden in der Turnierleitung (Reiter Turnier → K.O.-Runden):
 * Einrichten (P5-01/02), kompletter Baum (P5-03/04), ⇄ Tauschen/Ersetzen,
 * Boards und Durchgänge (P5-05), Rundennamen (P5-06), Freigabe je Runde
 * bzw. Durchgang (P5-07) und Haken „Leinwand“ (P5-11).
 */
export function KoPanel({ event, tournament }: { event: EventDetail; tournament: Tournament }) {
  const [ko, setKo] = useState<KoState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [swapFrom, setSwapFrom] = useState<{ gameId: string; playerId: string; round: number; name: string } | null>(null)
  const [replaceFor, setReplaceFor] = useState<{ game: KoGame; playerId: string; name: string } | null>(null)

  const load = () =>
    api
      .getKo(event.id)
      .then((state) => setKo(state))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))

  useEffect(() => {
    load()
    const interval = setInterval(load, 5000)
    const stop = createLiveConnection({
      setup: (connection) => connection.on('koUpdated', load),
      onConnected: async (connection) => {
        await connection.invoke('JoinEvent', event.id)
        load()
      },
    })
    return () => {
      clearInterval(interval)
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id])

  const run = async (action: () => Promise<KoState>) => {
    setBusy(true)
    setError(null)
    try {
      setKo(await action())
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const boards = [...event.boards].sort((a, b) => a.number - b.number)

  if (!ko) return <p style={{ color: TEXT_MUTED }}>{error ?? 'Lädt…'}</p>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} data-testid="ko-panel">
      {error && (
        <p role="alert" style={{ color: DANGER, margin: 0, fontWeight: 600 }}>
          {error}
        </p>
      )}

      {!ko.configured ? (
        <SetupForm ko={ko} tournament={tournament} busy={busy} onCreate={(body) => run(() => api.setupKo(event.id, body))} />
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
            {!ko.finalStarted && (
              <span style={{ color: WARNING, fontWeight: 700, fontSize: '0.85rem' }}>
                Freigeben geht erst nach „Vorrunde beenden → K.O.-Runde“ (Startseite).
              </span>
            )}
            {swapFrom && (
              <span style={{ color: GOLD, fontWeight: 700, fontSize: '0.85rem' }} data-testid="swap-hint">
                Tauschen: {swapFrom.name} – jetzt den zweiten Spieler derselben Runde antippen.{' '}
                <button type="button" onClick={() => setSwapFrom(null)}>
                  Abbrechen
                </button>
              </span>
            )}
            <span style={{ flex: 1 }} />
            <button type="button" onClick={() => openReport(event.id)}>
              Kunden-PDF
            </button>
            {!ko.rounds.some((r) => r.locked) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm('K.O.-Baum verwerfen und neu einrichten?')) run(() => api.resetKo(event.id))
                }}
              >
                Baum verwerfen
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '1rem', overflowX: 'auto', alignItems: 'flex-start', paddingBottom: '0.5rem' }}>
            {ko.rounds.map((round) => (
              <RoundColumn
                key={round.number}
                eventId={event.id}
                ko={ko}
                round={round}
                boards={boards}
                busy={busy}
                swapFrom={swapFrom}
                onRun={run}
                onStartSwap={setSwapFrom}
                onSwapTarget={(game, playerId) => {
                  if (!swapFrom) return
                  const from = swapFrom
                  setSwapFrom(null)
                  run(() => api.swapKoPlayers(event.id, from.gameId, from.playerId, game.id, playerId))
                }}
                onReplace={(game, playerId, name) => setReplaceFor({ game, playerId, name })}
              />
            ))}
          </div>
        </>
      )}

      {replaceFor && (
        <ReplaceDialog
          eventId={event.id}
          target={replaceFor}
          onCancel={() => setReplaceFor(null)}
          onReplace={(newPlayerId) => {
            const target = replaceFor
            setReplaceFor(null)
            run(() => api.replaceKoPlayer(event.id, target.game.id, target.playerId, newPlayerId))
          }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Einrichten (P5-01, P5-02)
// ---------------------------------------------------------------------------

function SetupForm({
  ko,
  tournament,
  busy,
  onCreate,
}: {
  ko: KoState
  tournament: Tournament
  busy: boolean
  onCreate: (body: { finalPlayers: number; gamesRoundOne: number; advancePerGame: number; bestOf: number; rounds: number; thirdPlace: boolean }) => void
}) {
  const [finalPlayers, setFinalPlayers] = useState(ko.finalPlaces || tournament.finalPlaces)
  const [games, setGames] = useState(Math.max(1, Math.floor((ko.finalPlaces || tournament.finalPlaces) / 2)))
  const [advance, setAdvance] = useState(1)
  const [rounds, setRounds] = useState(ko.defaultRounds)
  const [bestOf, setBestOf] = useState(1)
  const [thirdPlace, setThirdPlace] = useState(true)

  const sizes = gameSizes(finalPlayers, Math.max(1, games))
  const minSize = Math.min(...sizes)
  const valid = finalPlayers >= 2 && games >= 1 && minSize >= 2 && advance >= 1 && advance < minSize
  const preview = useMemo(() => (valid ? previewRounds(finalPlayers, games, advance) : []), [valid, finalPlayers, games, advance])
  const thirdPossible =
    preview.length >= 2 && preview[preview.length - 1].players === 2 && preview[preview.length - 2].players === 4 && preview[preview.length - 2].games === 2

  const field = { display: 'flex', flexDirection: 'column' as const, gap: '0.3rem', fontSize: '0.8rem', color: TEXT_MUTED }

  return (
    <div style={panelStyle()}>
      <div style={panelHeadStyle()}>
        <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>K.O.-Runden einrichten</h2>
      </div>
      <div style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={field}>
            Finalspieler
            <input type="number" min={2} value={finalPlayers} onChange={(e) => setFinalPlayers(Number(e.target.value))} style={{ width: '5rem' }} data-testid="ko-final-players" />
          </label>
          <label style={field}>
            Spiele in Runde 1
            <input type="number" min={1} value={games} onChange={(e) => setGames(Number(e.target.value))} style={{ width: '5rem' }} data-testid="ko-games" />
          </label>
          <label style={field}>
            Weiter pro Spiel
            <input type="number" min={1} value={advance} onChange={(e) => setAdvance(Number(e.target.value))} style={{ width: '5rem' }} data-testid="ko-advance" />
          </label>
          <label style={field}>
            Runden pro Spiel
            <input type="number" min={1} max={20} value={rounds} onChange={(e) => setRounds(Number(e.target.value))} style={{ width: '5rem' }} />
          </label>
          <label style={field}>
            Best of (1 gegen 1)
            <select value={bestOf} onChange={(e) => setBestOf(Number(e.target.value))}>
              {[1, 3, 5].map((n) => (
                <option key={n} value={n}>
                  Best of {n}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', opacity: thirdPossible ? 1 : 0.45 }}>
            <input type="checkbox" checked={thirdPlace && thirdPossible} disabled={!thirdPossible} onChange={(e) => setThirdPlace(e.target.checked)} />
            Spiel um Platz 3
          </label>
        </div>

        {!valid && (
          <p style={{ margin: 0, color: DANGER, fontSize: '0.85rem' }}>
            Jedes Spiel braucht mindestens 2 Spieler, und „Weiter pro Spiel“ muss kleiner sein als die Spielerzahl im Spiel.
          </p>
        )}

        {valid && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.85rem' }} data-testid="ko-preview">
            {preview.map((r, i) => {
              const last = i === preview.length - 1
              const heats = heatSizes(r.games, ko.boardCount)
              return (
                <div key={i} style={{ display: 'flex', gap: '0.6rem' }}>
                  <strong style={{ minWidth: '8rem', color: GOLD }}>{autoName(r.players, last)}</strong>
                  <span>
                    {r.players} Spieler · {r.games} {r.games === 1 ? 'Spiel' : 'Spiele'} {describeSizes(r.sizes)}
                    {!last && ` · ${r.advance} weiter`}
                    {heats.length > 1 && ` · ${heats.length} Durchgänge (${heats.join(' + ')})`}
                    {describeSizes(r.sizes) === '1 gegen 1' && bestOf > 1 && ` · Best of ${bestOf}`}
                  </span>
                </div>
              )
            })}
            {thirdPlace && thirdPossible && (
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <strong style={{ minWidth: '8rem', color: GOLD }}>3rd Place</strong>
                <span>Verlierer der Semi-Finals, vor dem Finale am mittleren Board</span>
              </div>
            )}
            <span style={{ color: TEXT_FAINT, fontSize: '0.78rem' }}>
              Setzliste nach Vorrunden-Rangliste. Nach Gruppen mit „2 weiter“ geht es über Kreuz weiter. Jede Runde bleibt danach änderbar.
            </span>
          </div>
        )}

        <button
          type="button"
          className="primary"
          style={{ alignSelf: 'flex-start' }}
          disabled={!valid || busy}
          data-testid="ko-create"
          onClick={() => onCreate({ finalPlayers, gamesRoundOne: games, advancePerGame: advance, bestOf, rounds, thirdPlace: thirdPlace && thirdPossible })}
        >
          K.O.-Baum erzeugen
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Eine Runde als Spalte des Baums
// ---------------------------------------------------------------------------

function RoundColumn({
  eventId,
  ko,
  round,
  boards,
  busy,
  swapFrom,
  onRun,
  onStartSwap,
  onSwapTarget,
  onReplace,
}: {
  eventId: string
  ko: KoState
  round: KoRound
  boards: { id: string; number: number }[]
  busy: boolean
  swapFrom: { gameId: string; playerId: string; round: number; name: string } | null
  onRun: (action: () => Promise<KoState>) => void
  onStartSwap: (from: { gameId: string; playerId: string; round: number; name: string }) => void
  onSwapTarget: (game: KoGame, playerId: string) => void
  onReplace: (game: KoGame, playerId: string, name: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [cfg, setCfg] = useState({ gameCount: round.gameCount, advancePerGame: round.advancePerGame, bestOf: round.bestOf, rounds: round.rounds, name: round.customName ?? '' })
  const heats = round.heats
  const maxHeat = Math.max(...round.games.map((g) => g.heat))
  const isLast = round.number === ko.rounds.length
  // Im Finale mit Platz 3 heißen die Durchgänge nach ihren Spielen.
  const heatTitle = (heat: number) => {
    const inHeat = round.games.filter((g) => g.heat === heat)
    if (inHeat.length > 0 && inHeat.every((g) => g.isThirdPlace)) return '3rd Place'
    if (heats.length > 1 && round.games.some((g) => g.isThirdPlace) && inHeat.every((g) => !g.isThirdPlace)) return round.name
    return heats.length > 1 ? `${round.name} · Durchgang ${heat}` : round.name
  }

  const openEdit = () => {
    setCfg({ gameCount: round.gameCount, advancePerGame: round.advancePerGame, bestOf: round.bestOf, rounds: round.rounds, name: round.customName ?? '' })
    setEditing(true)
  }

  return (
    <div style={{ ...panelStyle(), minWidth: '19rem', maxWidth: '21rem', flex: 'none' }} data-testid={`ko-round-${round.number}`}>
      <div style={{ ...panelHeadStyle(), flexDirection: 'column', alignItems: 'stretch', gap: '0.4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: GOLD, flex: 1, fontFamily: 'var(--lpd-font)', fontStyle: 'italic' }}>{round.name}</h2>
          <button type="button" onClick={editing ? () => setEditing(false) : openEdit} style={{ fontSize: '0.75rem' }}>
            {editing ? 'Schließen' : 'Ändern'}
          </button>
        </div>
        <span style={{ fontSize: '0.78rem', color: TEXT_MUTED }}>
          {round.players} Spieler · {round.gameCount} {round.gameCount === 1 ? 'Spiel' : 'Spiele'}
          {!isLast && ` · ${round.advancePerGame} weiter`}
          {round.games.some((g) => g.bestOf > 1) && ` · Best of ${round.bestOf}`} · {round.rounds} Runden
        </span>

        {editing && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.78rem', padding: '0.5rem', background: SURFACE_2, borderRadius: '0.5rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              Name
              <input value={cfg.name} placeholder={round.autoName} onChange={(e) => setCfg({ ...cfg, name: e.target.value })} style={{ flex: 1 }} />
            </label>
            {!round.locked ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
                <label>
                  Spiele <input type="number" min={1} value={cfg.gameCount} onChange={(e) => setCfg({ ...cfg, gameCount: Number(e.target.value) })} style={{ width: '3.5rem' }} />
                </label>
                <label>
                  Weiter <input type="number" min={1} value={cfg.advancePerGame} onChange={(e) => setCfg({ ...cfg, advancePerGame: Number(e.target.value) })} style={{ width: '3.5rem' }} />
                </label>
                <label>
                  Runden <input type="number" min={1} value={cfg.rounds} onChange={(e) => setCfg({ ...cfg, rounds: Number(e.target.value) })} style={{ width: '3.5rem' }} />
                </label>
                <label>
                  Best of{' '}
                  <select value={cfg.bestOf} onChange={(e) => setCfg({ ...cfg, bestOf: Number(e.target.value) })}>
                    {[1, 3, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <span style={{ color: TEXT_FAINT }}>Aufbau gesperrt – in dieser oder einer späteren Runde ist schon freigegeben.</span>
            )}
            <span style={{ color: TEXT_FAINT }}>Spiele/Weiter ändern baut diese und alle folgenden Runden neu auf.</span>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => {
                setEditing(false)
                onRun(() => api.updateKoRound(eventId, round.number, { ...cfg, name: cfg.name.trim() || null }))
              }}
            >
              Speichern
            </button>
          </div>
        )}

        {heats.map((h) => (
          <div key={h.heat} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {h.released ? (
              <span style={{ color: '#3ddc84', fontWeight: 700, fontSize: '0.8rem' }}>✓ {heatTitle(h.heat)} freigegeben</span>
            ) : (
              <button
                type="button"
                className="primary"
                disabled={busy || !h.ready || !ko.finalStarted}
                title={!h.ready ? 'Erst wenn alle Spieler feststehen und jedes Spiel ein Board hat' : undefined}
                data-testid={`ko-release-${round.number}-${h.heat}`}
                onClick={() => onRun(() => api.releaseKo(eventId, round.number, heats.length > 1 ? h.heat : null))}
              >
                {heatTitle(h.heat)} freigeben
              </button>
            )}
          </div>
        ))}
      </div>

      <div style={{ padding: '0.7rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        {heats.map((h) => (
          <div key={h.heat} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {heats.length > 1 && (
              <span style={{ fontSize: '0.72rem', color: TEXT_FAINT, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {isLast ? `${heatTitle(h.heat)} (${h.heat === 1 ? 'zuerst' : 'danach'})` : `Durchgang ${h.heat}`}
              </span>
            )}
            {round.games
              .filter((g) => g.heat === h.heat)
              .map((game) => (
                <GameCard
                  key={game.id}
                  eventId={eventId}
                  game={game}
                  boards={boards}
                  maxHeat={maxHeat}
                  busy={busy}
                  swapFrom={swapFrom}
                  onRun={onRun}
                  onStartSwap={onStartSwap}
                  onSwapTarget={onSwapTarget}
                  onReplace={onReplace}
                />
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function statusOf(game: KoGame): { text: string; color: string } {
  if (game.decided) return { text: 'beendet', color: TEXT_FAINT }
  if (game.started) return { text: 'läuft', color: '#3ddc84' }
  if (game.released) return { text: game.changedAt ? 'freigegeben · geändert' : 'freigegeben', color: GOLD }
  return { text: 'geplant', color: TEXT_MUTED }
}

function GameCard({
  eventId,
  game,
  boards,
  maxHeat,
  busy,
  swapFrom,
  onRun,
  onStartSwap,
  onSwapTarget,
  onReplace,
}: {
  eventId: string
  game: KoGame
  boards: { id: string; number: number }[]
  maxHeat: number
  busy: boolean
  swapFrom: { gameId: string; playerId: string; round: number; name: string } | null
  onRun: (action: () => Promise<KoState>) => void
  onStartSwap: (from: { gameId: string; playerId: string; round: number; name: string }) => void
  onSwapTarget: (game: KoGame, playerId: string) => void
  onReplace: (game: KoGame, playerId: string, name: string) => void
}) {
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const status = statusOf(game)
  const locked = game.started
  const swapping = swapFrom !== null && swapFrom.round === game.round && !locked
  const wins = new Map(game.legWins.map((w) => [w.playerId, w.wins]))

  return (
    <div
      data-testid="ko-game"
      style={{
        border: `1px solid ${game.started && !game.decided ? '#3ddc84' : BORDER}`,
        borderRadius: '0.6rem',
        background: SURFACE_2,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.6rem', borderBottom: `1px solid ${BORDER}`, fontSize: '0.78rem' }}>
        <strong style={{ fontSize: '0.85rem' }}>{game.label}</strong>
        <span style={{ color: status.color, fontWeight: 700 }}>{status.text}</span>
        <span style={{ flex: 1 }} />
        <select
          value={game.boardId ?? ''}
          disabled={locked || busy}
          title="Board"
          onChange={(e) => onRun(() => api.planKoGame(eventId, game.id, { boardId: e.target.value || null }))}
          style={{ fontSize: '0.75rem' }}
        >
          <option value="">Board –</option>
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              Board {b.number}
            </option>
          ))}
        </select>
        <select
          value={game.heat}
          disabled={locked || busy}
          title="Durchgang"
          onChange={(e) => onRun(() => api.planKoGame(eventId, game.id, { boardId: game.boardId, heat: Number(e.target.value) }))}
          style={{ fontSize: '0.75rem' }}
        >
          {Array.from({ length: maxHeat + 1 }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h}>
              D{h}
            </option>
          ))}
        </select>
      </div>

      {game.slots.map((slot) => {
        const place = slot.playerId ? game.result.indexOf(slot.playerId) : -1
        const advanced = place >= 0 && place < game.advance
        const isSwapSource = swapFrom?.playerId === slot.playerId && swapFrom?.gameId === game.id
        const canTarget = swapping && slot.playerId && !isSwapSource
        return (
          <div
            key={slot.index}
            data-testid="ko-slot"
            onClick={canTarget ? () => onSwapTarget(game, slot.playerId!) : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.35rem 0.6rem',
              fontSize: '0.85rem',
              borderBottom: `1px solid ${BORDER}`,
              cursor: canTarget ? 'pointer' : undefined,
              background: isSwapSource ? 'rgba(244,197,45,.22)' : canTarget ? 'rgba(244,197,45,.07)' : advanced ? 'rgba(61,220,132,.08)' : undefined,
              position: 'relative',
            }}
          >
            <span style={{ width: '2rem', color: TEXT_FAINT, fontSize: '0.72rem' }}>{slot.seedRank ? `#${slot.seedRank}` : ''}</span>
            {slot.playerId ? (
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: advanced ? 800 : 600, color: game.decided && !advanced ? TEXT_FAINT : undefined }}>
                {slot.name}
                {advanced && ' 🏆'}
              </span>
            ) : (
              <span style={{ flex: 1, color: TEXT_FAINT, fontStyle: 'italic' }}>{slot.placeholder}</span>
            )}
            {slot.mark && <span style={{ fontSize: '0.68rem', color: WARNING, fontWeight: 700 }}>{slot.mark}</span>}
            {game.bestOf > 1 && slot.playerId && <strong style={{ color: GOLD }}>{wins.get(slot.playerId) ?? 0}</strong>}
            {slot.playerId && !locked && !swapping && (
              <button
                type="button"
                aria-label={`${slot.name}: tauschen oder ersetzen`}
                data-testid="ko-swap-menu"
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuFor(menuFor === slot.playerId ? null : slot.playerId)
                }}
                style={{ padding: '0 0.4rem', fontSize: '0.9rem' }}
              >
                ⇄
              </button>
            )}
            {menuFor === slot.playerId && slot.playerId && (
              <div
                style={{ position: 'absolute', right: '0.4rem', top: '100%', zIndex: 20, display: 'flex', flexDirection: 'column', gap: '0.3rem', padding: '0.4rem', background: '#0b0e12', border: `1px solid ${GOLD}`, borderRadius: '0.5rem' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuFor(null)
                    onStartSwap({ gameId: game.id, playerId: slot.playerId!, round: game.round, name: slot.name ?? '' })
                  }}
                >
                  Tauschen mit …
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuFor(null)
                    onReplace(game, slot.playerId!, slot.name ?? '')
                  }}
                >
                  Ersetzen …
                </button>
              </div>
            )}
          </div>
        )
      })}

      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.6rem', fontSize: '0.75rem', color: TEXT_MUTED }}>
        <input
          type="checkbox"
          checked={game.showOnLeinwand}
          disabled={busy}
          data-testid="ko-leinwand"
          onChange={(e) => onRun(() => api.planKoGame(eventId, game.id, { boardId: game.boardId, showOnLeinwand: e.target.checked }))}
        />
        Leinwand
      </label>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Ersetzen (P5-04): Nachrücker ab Platz N+1, Vorschlag vorausgewählt
// ---------------------------------------------------------------------------

function ReplaceDialog({
  eventId,
  target,
  onCancel,
  onReplace,
}: {
  eventId: string
  target: { game: KoGame; playerId: string; name: string }
  onCancel: () => void
  onReplace: (newPlayerId: string) => void
}) {
  const [list, setList] = useState<KoSubstitute[] | null>(null)
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)

  useEffect(() => {
    api
      .getKoSubstitutes(eventId)
      .then((l) => {
        setList(l)
        setChosen(l.find((s) => s.suggested)?.playerId ?? null)
      })
      .catch(() => setList([]))
  }, [eventId])

  const term = search.trim().toLowerCase()
  const shown = (list ?? []).filter((s) => !term || s.name.toLowerCase().includes(term))

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ ...panelStyle(), width: '28rem', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }} data-testid="ko-replace-dialog">
        <div style={panelHeadStyle()}>
          <h2 style={{ margin: 0, fontSize: '0.95rem' }}>
            {target.name} ersetzen ({target.game.label})
          </h2>
        </div>
        <div style={{ padding: '0.8rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', minHeight: 0 }}>
          <input placeholder="Name suchen …" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
          <div style={{ overflowY: 'auto', maxHeight: '50vh', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            {list === null && <span>Lädt…</span>}
            {list !== null && shown.length === 0 && <span style={{ color: TEXT_FAINT }}>Keine Nachrücker gefunden.</span>}
            {shown.map((s) => (
              <label
                key={s.playerId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.35rem 0.5rem',
                  borderRadius: '0.4rem',
                  background: chosen === s.playerId ? 'rgba(244,197,45,.15)' : undefined,
                  cursor: 'pointer',
                }}
              >
                <input type="radio" name="ko-substitute" checked={chosen === s.playerId} onChange={() => setChosen(s.playerId)} />
                <span style={{ width: '2.6rem', color: TEXT_FAINT, fontSize: '0.8rem' }}>{s.rank ? `${s.rank}.` : '–'}</span>
                <span style={{ flex: 1 }}>{s.name}</span>
                {s.score !== null && <span style={{ color: TEXT_MUTED, fontSize: '0.8rem' }}>{s.score}</span>}
                {s.suggested && <span style={{ color: GOLD, fontSize: '0.72rem', fontWeight: 700 }}>Vorschlag</span>}
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
            <button type="button" onClick={onCancel}>
              Abbrechen
            </button>
            <button type="button" className="primary" disabled={!chosen} onClick={() => chosen && onReplace(chosen)} data-testid="ko-replace-confirm">
              Ersetzen
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
