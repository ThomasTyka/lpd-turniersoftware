import type { Game, KoGame, KoState } from './api'

/** Ein Wurf ab 100 als kurzer Akzent in der Kachel (P5-12). */
export interface ThrowAccent {
  key: string
  koGameId: string
  playerId: string
  score: number
}

const STAGE_W = 1920
const HEADER_H = 150
const SIDE = 40

function Header({ title, lpdLogo, customerLogo }: { title: string; lpdLogo: React.ReactNode; customerLogo: React.ReactNode }) {
  return (
    <header style={{ height: HEADER_H, padding: `0 ${SIDE}px`, display: 'grid', gridTemplateColumns: '340px 1fr 340px', alignItems: 'center' }}>
      {lpdLogo}
      <h1 className="lw-title" style={{ fontSize: 88, textAlign: 'center' }}>
        {title}
      </h1>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>{customerLogo}</div>
    </header>
  )
}

function roundTitle(ko: KoState, round: number) {
  const r = ko.rounds.find((x) => x.number === round)
  if (!r) return ''
  return round === ko.rounds.length ? 'FINAL' : r.name.toUpperCase()
}

function nameOf(game: KoGame, playerId: string) {
  return game.slots.find((s) => s.playerId === playerId)?.name ?? '?'
}

// ---------------------------------------------------------------------------
// Turnierbaum (P5-04, P5-11)
// ---------------------------------------------------------------------------

/**
 * Turnierbaum für die Leinwand: jede Runde eine Spalte, Spiele gleichmäßig
 * verteilt; offene Plätze zeigen ihre Herkunft („Sieger Spiel 3“),
 * Weitergekommene gold mit 🏆, Durchgang und Board klein.
 */
export function BracketView({ ko, lpdLogo, customerLogo }: { ko: KoState | null; lpdLogo: React.ReactNode; customerLogo: React.ReactNode }) {
  const rounds = ko?.rounds ?? []
  const listH = 1080 - 10 - HEADER_H - 70
  const tallest = Math.max(1, ...rounds.map((r) => r.games.reduce((sum, g) => sum + g.slots.length + 0.9, 0)))
  const rowH = Math.max(26, Math.min(64, Math.floor(listH / tallest)))
  const colW = rounds.length ? Math.min(460, Math.floor((STAGE_W - 2 * SIDE - (rounds.length - 1) * 28) / rounds.length)) : 0
  const font = Math.round(rowH * 0.56)

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }} data-testid="leinwand-bracket">
      <div className="lw-stripe" />
      <Header title="TURNIERBAUM" lpdLogo={lpdLogo} customerLogo={customerLogo} />
      {!ko?.configured ? (
        <p style={{ margin: '120px 0 0', textAlign: 'center', fontSize: 54, fontWeight: 700, color: 'var(--lw-muted)' }}>Der K.O.-Baum wird gerade erstellt …</p>
      ) : (
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center', gap: 28, padding: `0 ${SIDE}px 26px` }}>
          {rounds.map((round) => (
            <div key={round.number} style={{ width: colW, display: 'flex', flexDirection: 'column' }}>
              <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: '4px solid var(--lpd-gold)', fontSize: 36, fontWeight: 900, fontStyle: 'italic', color: 'var(--lw-text)' }}>
                {roundTitle(ko, round.number)}
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', paddingTop: 10 }}>
                {round.games.map((game) => (
                  <BracketGame key={game.id} game={game} rowH={rowH} font={font} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function BracketGame({ game, rowH, font }: { game: KoGame; rowH: number; font: number }) {
  const wins = new Map(game.legWins.map((w) => [w.playerId, w.wins]))
  const live = game.started && !game.decided
  return (
    <div
      data-testid="bracket-game"
      style={{
        border: `3px solid ${live ? 'var(--lpd-gold)' : 'var(--lw-line)'}`,
        borderRadius: 8,
        overflow: 'hidden',
        background: 'var(--lw-row-alt)',
        margin: '4px 0',
      }}
    >
      <div style={{ height: Math.round(rowH * 0.62), display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 10px', fontSize: Math.round(font * 0.62), fontWeight: 800, color: 'var(--lw-muted)', background: 'var(--lw-cell)' }}>
        <span>{game.isThirdPlace ? '3RD PLACE' : game.label.toUpperCase()}</span>
        <span>
          {live ? 'LÄUFT · ' : ''}
          {game.boardNumber ? `BOARD ${game.boardNumber}` : ''}
          {game.heat > 1 ? ` · D${game.heat}` : ''}
        </span>
      </div>
      {game.slots.map((slot) => {
        const place = slot.playerId ? game.result.indexOf(slot.playerId) : -1
        const advanced = place >= 0 && place < game.advance
        const out = game.decided && !advanced
        return (
          <div
            key={slot.index}
            style={{
              height: rowH,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '0 10px',
              borderTop: '2px solid var(--lw-line)',
              fontSize: font,
              fontWeight: advanced ? 900 : 700,
              background: advanced ? 'rgba(244,197,45,.22)' : undefined,
              color: out ? 'var(--lw-muted)' : 'var(--lw-text)',
            }}
          >
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontStyle: slot.playerId ? 'normal' : 'italic', opacity: slot.playerId ? 1 : 0.6 }}>
              {slot.name ?? slot.placeholder}
            </span>
            {game.bestOf > 1 && slot.playerId && game.started && <span style={{ color: 'var(--lpd-gold)', fontWeight: 900 }}>{wins.get(slot.playerId) ?? 0}</span>}
            {advanced && <span>🏆</span>}
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Spiele live (P5-12, P5-13)
// ---------------------------------------------------------------------------

function gridFor(n: number): { cols: number; rows: number } {
  if (n <= 1) return { cols: 1, rows: 1 }
  if (n === 2) return { cols: 2, rows: 1 }
  if (n === 3) return { cols: 3, rows: 1 }
  if (n === 4) return { cols: 2, rows: 2 }
  if (n <= 6) return { cols: 3, rows: 2 }
  return { cols: 4, rows: Math.ceil(n / 4) }
}

/**
 * „Spiele“: die in der Turnierleitung angehakten K.O.-Spiele als Kacheln,
 * live bei jeder Aufnahme. Am Zug gold, Runde/Satz/Shootout, Wurf ab 100
 * leuchtet kurz auf; beendete Spiele sortiert mit 🏆, bis umgeschaltet wird.
 */
export function GamesView({
  ko,
  accents,
  lpdLogo,
  customerLogo,
}: {
  ko: KoState | null
  accents: ThrowAccent[]
  lpdLogo: React.ReactNode
  customerLogo: React.ReactNode
}) {
  const games = (ko?.rounds ?? []).flatMap((r) => r.games).filter((g) => g.showOnLeinwand)
  const { cols, rows } = gridFor(games.length)
  const areaH = 1080 - 10 - HEADER_H - 30
  const tileH = Math.floor((areaH - (rows - 1) * 24) / rows)

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }} data-testid="leinwand-games">
      <div className="lw-stripe" />
      <Header title={games.length === 1 && ko && games[0].round === ko.rounds.length && !games[0].isThirdPlace ? 'FINAL' : 'K.O.-RUNDE'} lpdLogo={lpdLogo} customerLogo={customerLogo} />
      {games.length === 0 ? (
        <p style={{ margin: '120px 0 0', textAlign: 'center', fontSize: 54, fontWeight: 700, color: 'var(--lw-muted)' }}>Gleich geht es weiter …</p>
      ) : (
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoRows: tileH, gap: 24, padding: `0 ${SIDE}px 30px` }}>
          {games.map((g) => (
            <GameTile key={g.id} ko={ko!} game={g} height={tileH} big={games.length <= 2} accent={accents.filter((a) => a.koGameId === g.id).at(-1) ?? null} />
          ))}
        </div>
      )}
    </div>
  )
}

function GameTile({ ko, game, height, big, accent }: { ko: KoState; game: KoGame; height: number; big: boolean; accent: ThrowAccent | null }) {
  const leg: Game | null = game.currentLeg
  const isFinal = game.round === ko.rounds.length && !game.isThirdPlace
  const roundName = game.isThirdPlace ? '3RD PLACE' : isFinal ? 'FINAL' : `${roundTitle(ko, game.round)} · ${game.label.toUpperCase()}`
  const wins = new Map(game.legWins.map((w) => [w.playerId, w.wins]))
  const shootout = leg !== null && leg.status === 'InProgress' && leg.shootoutNumber > 0

  // Zeilen: laufend in Wurfreihenfolge, beendet nach Endstand (P5-13), vorher die Plätze.
  type Row = { id: string | null; name: string; total: number | null; current: boolean; advanced: boolean; shoot: number[] }
  let rowsData: Row[]
  if (game.decided) {
    rowsData = game.result.map((id, i) => {
      const entry = leg?.entries.find((e) => e.playerId === id)
      return { id, name: nameOf(game, id), total: game.bestOf > 1 ? (wins.get(id) ?? 0) : (entry?.total ?? null), current: false, advanced: i < game.advance, shoot: entry?.shootoutScores ?? [] }
    })
  } else if (leg) {
    rowsData = leg.entries.map((e) => ({ id: e.playerId, name: e.playerName, total: e.total, current: e.playerId === leg.currentTurnPlayerId, advanced: false, shoot: e.shootoutScores ?? [] }))
  } else {
    rowsData = game.slots.map((s) => ({ id: s.playerId, name: s.name ?? s.placeholder ?? '', total: null, current: false, advanced: false, shoot: [] }))
  }

  const headH = big ? 90 : 64
  const infoH = big ? 60 : 44
  const rowH = Math.max(40, Math.min(big ? 150 : 110, Math.floor((height - headH - infoH - 10) / Math.max(rowsData.length, 2))))
  const font = Math.round(rowH * 0.5)

  let info = ''
  if (game.decided) info = 'ENDSTAND'
  else if (shootout) info = leg!.shootoutNumber > 1 ? `SHOOTOUT ${leg!.shootoutNumber}` : 'SHOOTOUT'
  else if (leg) {
    const current = leg.entries.find((e) => e.playerId === leg.currentTurnPlayerId)
    const round = current ? Math.min(current.roundScores.length + 1, leg.rounds ?? 1) : leg.rounds
    info = leg.rounds ? `RUNDE ${round}/${leg.rounds}` : ''
  } else info = game.released ? 'GLEICH GEHT’S LOS' : 'IN VORBEREITUNG'
  if (game.bestOf > 1 && game.started && !game.decided) {
    const ids = game.slots.map((s) => s.playerId ?? '')
    info = `SATZ ${leg?.legNumber ?? 1} · ${ids.map((id) => wins.get(id) ?? 0).join(' : ')}${info ? ` · ${info}` : ''}`
  }

  return (
    <div data-testid="game-tile" style={{ border: `4px solid ${leg && !game.decided ? 'var(--lpd-gold)' : 'var(--lw-line)'}`, borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: 'var(--lw-row-alt)' }}>
      <div style={{ height: headH, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px', background: 'var(--lw-cell)' }}>
        <span style={{ fontSize: Math.round(headH * 0.58), fontWeight: 900, fontStyle: 'italic', color: isFinal ? 'var(--lpd-gold)' : 'var(--lw-text)' }}>{roundName}</span>
        <span style={{ fontSize: Math.round(headH * 0.4), fontWeight: 800, color: 'var(--lw-muted)' }}>{game.boardNumber ? `BOARD ${game.boardNumber}` : ''}</span>
      </div>
      <div style={{ height: infoH, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(infoH * 0.6), fontWeight: 900, color: shootout ? '#d0103a' : 'var(--lw-text-2)', letterSpacing: '0.04em' }}>
        {info}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 14px 10px' }}>
        {rowsData.map((row, i) => {
          const accented = accent && accent.playerId === row.id
          const dimmed = shootout && row.id && !leg!.shootoutPlayerIds.includes(row.id)
          return (
            <div
              key={row.id ?? i}
              style={{
                height: rowH,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '0 14px',
                borderBottom: '3px solid var(--lw-line)',
                borderRadius: row.current ? 8 : 0,
                background: row.current ? 'var(--lpd-gold-btn)' : row.advanced ? 'rgba(244,197,45,.22)' : undefined,
                color: row.current ? 'var(--lpd-on-gold)' : 'var(--lw-text)',
                opacity: dimmed ? 0.4 : 1,
                transition: 'background .3s',
              }}
            >
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: font, fontWeight: 800, fontStyle: row.id ? 'normal' : 'italic' }}>
                {row.name}
                {row.advanced && ' 🏆'}
              </span>
              {row.shoot.length > 0 && <span style={{ fontSize: Math.round(font * 0.55), fontWeight: 800, color: row.current ? 'var(--lpd-on-gold)' : '#d0103a' }}>SO {row.shoot.join(' / ')}</span>}
              {accented && (
                <span key={accent!.key} className="lw-accent" style={{ fontSize: Math.round(font * (accent!.score === 180 ? 1.1 : 0.8)), fontWeight: 900, color: row.current ? 'var(--lpd-on-gold)' : 'var(--lpd-gold)' }}>
                  {accent!.score === 180 ? '180!' : `+${accent!.score}`}
                </span>
              )}
              <span style={{ fontSize: Math.round(font * 1.15), fontWeight: 900, fontVariantNumeric: 'tabular-nums', minWidth: font * 2, textAlign: 'right' }}>{row.total ?? ''}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
