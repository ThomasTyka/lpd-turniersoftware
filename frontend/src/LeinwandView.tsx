import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LogoBadge, LogoStyleContext } from './LogoBadge'
import { parseLogoStyle } from './logoAnalysis'
import { api, type Game, type KoState, type LeaderboardEntry, type LeinwandInfo, type LeinwandSettings, type PairingBoard } from './api'
import { BracketView, GamesView, ViewTitle, type ThrowAccent } from './LeinwandKo'
import { CeremonyView } from './LeinwandCeremony'
import lpdHell from './assets/lpd-hell.png'
import logoLight from './assets/logo-full-transparent.svg'
import logoDark from './assets/logo-black-text-transparent-trimmed.png'
import { createLiveConnection, retryUntilSuccess } from './realtime'
import './leinwand.css'

/** Bühne der Leinwand (P4-01: 43"-TV quer, Ersatz Beamer). */
const STAGE_W = 1920
const STAGE_H = 1080

const DEFAULT_SETTINGS: LeinwandSettings = {
  activeScenes: [],
  intervalSeconds: 10,
  pinnedScene: null,
  output: 'TV',
  scrollSeconds: 8,
  scrollStepRows: 5,
  paused: false,
  view: 'welcome',
}

/** Höchstens 10 Spiele pro Zeile (E-28). */
const MAX_GAMES = 10
/** Zeilen pro Bildschirm (P4-42: TV 12–14, Beamer weniger). */
const ROWS = { TV: 13, Beamer: 10 } as const
/** Welcome: Seite 1 „Willkommen“, Seite 2 „Dein Weg ins Finale“. */
const WELCOME_PAGE_MS = 12000

/**
 * Leinwand (Paket 4). Zeigt genau eine Ansicht, die die Turnierleitung
 * wählt („Leinwand zeigt“, P4-31/P5-11): Welcome oder Rangliste Vorrunde.
 * Ausgabe TV/Beamer, Tempo, Schrittweite und Pause kommen aus der
 * Leinwand-Steuerung und wirken ohne Neuladen (P4-40, P4-03).
 *
 * Ohne Anmeldung, über ?leinwand=<eventId>. Eine SignalR-Verbindung für
 * alle Boards (für Ranglisten-Neuladen nach Spielende und die
 * 180-Einblendung) plus die Leinwand-Gruppe des Events.
 */
export function LeinwandView({ eventId }: { eventId: string }) {
  const [settings, setSettings] = useState<LeinwandSettings>(DEFAULT_SETTINGS)
  const [info, setInfo] = useState<LeinwandInfo | null>(null)
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null)
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'disconnected'>('connecting')
  const [highlight, setHighlight] = useState<{ playerName: string; score: number } | null>(null)
  // Paket 5: K.O.-Baum mit laufenden Sätzen für „Turnierbaum“ und „Spiele“.
  const [ko, setKo] = useState<KoState | null>(null)
  const [accents, setAccents] = useState<ThrowAccent[]>([])
  const koRef = useRef<KoState | null>(null)
  koRef.current = ko
  const scale = useStageScale()
  const reloadRef = useRef<{ info: () => void; entries: () => void; ko: () => void }>({ info: () => {}, entries: () => {}, ko: () => {} })

  // Erste Abrufe mit Wiederholung (E-18), danach regelmäßig nachladen:
  // Event- und Turnier-Einstellungen melden sich nicht live.
  useEffect(() => {
    let cancelled = false
    retryUntilSuccess(() => api.getLeinwandSettings(eventId), () => cancelled).then((s) => {
      if (!cancelled && s) setSettings(s)
    })
    const loadInfo = () =>
      api
        .getLeinwandInfo(eventId)
        .then((i) => !cancelled && setInfo(i))
        .catch(() => {})
    const loadEntries = () =>
      api
        .getLeinwandLeaderboard(eventId)
        .then((e) => !cancelled && setEntries(e))
        .catch(() => {})
    retryUntilSuccess(() => api.getLeinwandInfo(eventId), () => cancelled).then((i) => {
      if (!cancelled && i) setInfo(i)
    })
    retryUntilSuccess(() => api.getLeinwandLeaderboard(eventId), () => cancelled).then((e) => {
      if (!cancelled && e) setEntries(e)
    })
    const loadKo = () =>
      api
        .getKo(eventId, true)
        .then((k) => !cancelled && setKo(k))
        .catch(() => {})
    loadKo()
    const infoTimer = setInterval(loadInfo, 30000)
    const entriesTimer = setInterval(loadEntries, 15000)
    const koTimer = setInterval(loadKo, 10000)
    reloadRef.current = { info: loadInfo, entries: loadEntries, ko: loadKo }
    return () => {
      cancelled = true
      clearInterval(infoTimer)
      clearInterval(entriesTimer)
      clearInterval(koTimer)
    }
  }, [eventId])

  useEffect(() => {
    let cancelled = false
    let stop: (() => void) | null = null
    const lastRoundCounts = new Map<string, number>()
    let boards: PairingBoard[] = []

    // 180-Einblendung (bis P2-22 die Rekord-Einblendung bringt) und
    // Ranglisten-Neuladen nach „Spiel beenden“ (P2-14).
    const applyUpdate = (game: Game) => {
      for (const entry of game.entries) {
        const key = `${game.id}:${entry.playerId}`
        // Erster Wurf seit dem Laden: Vergleichsstand aus dem K.O.-Baum (laufender Satz).
        const knownLeg = koRef.current?.rounds.flatMap((r) => r.games).find((g) => g.currentLeg?.id === game.id)?.currentLeg
        const before = lastRoundCounts.get(key) ?? knownLeg?.entries.find((e) => e.playerId === entry.playerId)?.roundScores.length
        lastRoundCounts.set(key, entry.roundScores.length)
        const last = entry.roundScores[entry.roundScores.length - 1]
        if (before === undefined || entry.roundScores.length <= before) continue
        if (game.koGameId) {
          // K.O. (P5-12): kein Vollbild, nur ein kurzer Akzent in der Kachel.
          if (last >= 100) {
            const accent = { key: `${key}:${entry.roundScores.length}`, koGameId: game.koGameId, playerId: entry.playerId, score: last }
            setAccents((list) => [...list.slice(-10), accent])
            setTimeout(() => setAccents((list) => list.filter((a) => a.key !== accent.key)), 1900)
          }
        } else if (last === 180) {
          setHighlight({ playerName: entry.playerName, score: 180 })
          setTimeout(() => setHighlight(null), 4000)
        }
      }
      if (game.koGameId) {
        // Laufenden Satz direkt in den Baum übernehmen; bei Satz-/Spielende neu laden.
        setKo((current) =>
          current
            ? {
                ...current,
                rounds: current.rounds.map((r) => ({
                  ...r,
                  games: r.games.map((g) => (g.id === game.koGameId && (!g.currentLeg || g.currentLeg.id === game.id) ? { ...g, currentLeg: game } : g)),
                })),
              }
            : current,
        )
        if (game.status === 'Finished') reloadRef.current.ko()
      }
      if (game.closedAt) reloadRef.current.entries()
    }

    retryUntilSuccess(() => api.getPairingBoards(eventId), () => cancelled).then((loaded) => {
      if (cancelled || !loaded) return
      boards = loaded
      stop = createLiveConnection({
        setup: (connection) => {
          connection.on('gameUpdated', applyUpdate)
          connection.on('gameStarted', applyUpdate)
          connection.on('leinwandSettingsUpdated', (updated: LeinwandSettings) => setSettings(updated))
          connection.on('brandingUpdated', () => reloadRef.current.info())
          connection.on('koUpdated', () => reloadRef.current.ko())
        },
        // Nach jedem (Neu-)Verbinden alles neu laden (E-18).
        onConnected: async (connection) => {
          await Promise.all([...boards.map((b) => connection.invoke('JoinBoard', b.id)), connection.invoke('JoinLeinwand', eventId)])
          const latest = await api.getLeinwandSettings(eventId)
          if (!cancelled) setSettings(latest)
          reloadRef.current.info()
          reloadRef.current.entries()
          reloadRef.current.ko()
        },
        onStateChange: (state) => {
          if (!cancelled) setConnectionState(state)
        },
      })
    })

    return () => {
      cancelled = true
      stop?.()
    }
  }, [eventId])

  const output = settings.output === 'Beamer' ? 'Beamer' : 'TV'
  const view = settings.view ?? 'welcome'
  const logoVersion = info?.hasLogo ? (info.logoVersion ?? 'x') : null
  const customerLogo = logoVersion ? api.logoUrl(eventId, logoVersion) : null

  return (
    <LogoStyleContext.Provider value={parseLogoStyle(info?.logoStyle)}>
    <BeamerContext.Provider value={output === 'Beamer' && view !== 'ceremony'}>
    <div className="lw-root" data-testid="leinwand">
      <div
        className={`lw-stage ${output === 'Beamer' ? 'beamer' : 'tv'}`}
        data-output={output}
        style={{ transform: `translate(${scale.x}px, ${scale.y}px) scale(${scale.s})` }}
      >
        <div key={view} className="lw-view" data-view={view}>
          {view === 'leaderboard' ? (
            <LeaderboardView entries={entries} info={info} settings={settings} output={output} customerLogo={customerLogo} />
          ) : view === 'bracket' ? (
            <BracketView ko={ko} eventName={info?.eventName ?? ''} lpdLogo={<LpdLogo output={output} height={96} />} customerLogo={<CustomerLogo src={customerLogo} height={112} width={300} />} />
          ) : view === 'ceremony' ? (
            // P6-01: Siegersheet bleibt auch im Beamer-Modus dunkel (Video).
            <CeremonyView ko={ko} eventName={info?.eventName ?? ''} lpdLogo={lpdHell} customerLogo={customerLogo} />
          ) : view === 'games' ? (
            <GamesView ko={ko} eventName={info?.eventName ?? ''} accents={accents} lpdLogo={<LpdLogo output={output} height={96} />} customerLogo={<CustomerLogo src={customerLogo} height={112} width={300} />} />
          ) : (
            <WelcomeView eventId={eventId} info={info} output={output} customerLogo={customerLogo} />
          )}
        </div>
        {connectionState === 'disconnected' && (
          <div
            title="Verbindung zum Laptop getrennt"
            style={{ position: 'absolute', top: 22, right: 22, width: 18, height: 18, borderRadius: '50%', background: '#d0103a' }}
          />
        )}
        {highlight && <HighlightOverlay playerName={highlight.playerName} score={highlight.score} />}
      </div>
    </div>
    </BeamerContext.Provider>
    </LogoStyleContext.Provider>
  )
}

/** Skaliert die 1920×1080-Bühne aufs Fenster (mittig, Seitenverhältnis bleibt). */
function useStageScale() {
  const compute = () => {
    const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H)
    return { s, x: (window.innerWidth - STAGE_W * s) / 2, y: (window.innerHeight - STAGE_H * s) / 2 }
  }
  const [scale, setScale] = useState(compute)
  useEffect(() => {
    const onResize = () => setScale(compute())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return scale
}

function LpdLogo({ output, height }: { output: 'TV' | 'Beamer'; height: number }) {
  // LPD-Logo hell auf dunklem Grund, dunkel auf hellem Grund (D-04).
  return <img src={output === 'Beamer' ? logoDark : logoLight} alt="Let's Play Darts" style={{ height, display: 'block' }} />
}

function CustomerLogo({ src, height, width }: { src: string | null; height: number; width: number }) {
  // E-50: aufbereitetes Logo in passender Darstellung, so groß wie möglich.
  const style = useContext(LogoStyleContext)
  const beamer = useContext(BeamerContext)
  if (!src) return <div style={{ width }} />
  return <LogoBadge src={src} style={style} height={height} maxWidth={width} onLight={beamer} />
}

const BeamerContext = createContext(false)

// ---------------------------------------------------------------------------
// Rangliste Vorrunde (P4-02, P4-03, P4-04, P4-41, P4-42, E-25, E-28)
// ---------------------------------------------------------------------------

const HEADER_H = 150
const COLUMN_HEAD_H = 54
const SIDE_PAD = 40
const BOTTOM_PAD = 26
const LIST_H = STAGE_H - 10 - HEADER_H - COLUMN_HEAD_H - BOTTOM_PAD

function LeaderboardView({
  entries,
  info,
  settings,
  output,
  customerLogo,
}: {
  entries: LeaderboardEntry[] | null
  info: LeinwandInfo | null
  settings: LeinwandSettings
  output: 'TV' | 'Beamer'
  customerLogo: string | null
}) {
  const rows = ROWS[output]
  const rowH = Math.floor(LIST_H / rows)
  const sorted = entries ? [...entries].sort((a, b) => b.score - a.score) : []
  const finalPlaces = info?.finalPlaces ?? 16
  const step = Math.max(1, Math.min(settings.scrollStepRows ?? 5, rows))
  const seconds = settings.scrollSeconds ?? 8
  const paused = settings.paused ?? false
  const maxOffset = Math.max(0, sorted.length - rows)

  const spotlight = useFinalSpotlight(sorted, finalPlaces)
  const { offset, fading } = useStepScroll({ maxOffset, step, seconds, paused, focusRow: spotlight.focusRow })
  const setRowRef = useRowFlip(sorted.map((e) => e.playerId).join(','))

  // Spalten: Platz · Name · Summe · 10 Spiele · „X Spiele“
  const fontScale = output === 'Beamer' ? 1.12 : 1
  const gameW = output === 'Beamer' ? 88 : 84
  const columns = `110px minmax(0, 1fr) 170px repeat(${MAX_GAMES}, ${gameW}px) 120px`
  const gap = output === 'Beamer' ? 8 : 10

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="lw-stripe" />
      <header
        style={{
          height: HEADER_H,
          padding: `0 ${SIDE_PAD}px`,
          display: 'grid',
          gridTemplateColumns: '340px minmax(0, 1fr) 340px',
          alignItems: 'center',
          gap: 20,
        }}
      >
        <LpdLogo output={output} height={96} />
        {/* Thomas 06.12.2026: Turniername groß, „Rangliste Vorrunde“ klein darunter. */}
        <div data-testid="leinwand-title">
          <ViewTitle title={info?.eventName ?? ''} subtitle="Rangliste Vorrunde" />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <CustomerLogo src={customerLogo} height={112} width={300} />
        </div>
      </header>

      <div style={{ padding: `0 ${SIDE_PAD}px`, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="lw-board-head" style={{ height: COLUMN_HEAD_H, gridTemplateColumns: columns, columnGap: gap, fontSize: 30 * fontScale, paddingBottom: 6 }}>
          <span style={{ textAlign: 'center' }}>Platz</span>
          <span>Name</span>
          <span style={{ textAlign: 'right', paddingRight: 14 }}>Summe</span>
          <span style={{ gridColumn: `span ${MAX_GAMES}`, textAlign: 'center' }}>
            {info?.bestOf ? `Gewertet: beste ${info.bestOf}` : 'Spiele'}
          </span>
          <span />
        </div>

        {entries === null && <EmptyNote text="Lädt …" />}
        {entries !== null && sorted.length === 0 && <EmptyNote text="Noch keine beendeten Spiele" />}

        {sorted.length > 0 && (
          <div style={{ height: rowH * rows, overflow: 'hidden', position: 'relative' }}>
            <div
              data-testid="leinwand-rows"
              data-offset={offset}
              style={{
                transform: `translateY(${-offset * rowH}px)`,
                transition: fading ? 'none' : 'transform 0.9s cubic-bezier(0.4, 0, 0.2, 1)',
                opacity: fading ? 0 : 1,
              }}
            >
              {sorted.map((entry, i) => {
                const place = i + 1
                const games = entry.gameScores.slice(0, MAX_GAMES)
                const classes = ['lw-row']
                if (place === finalPlaces && sorted.length > finalPlaces) classes.push('final-line')
                if (spotlight.ids.has(entry.playerId)) classes.push('spotlight')
                return (
                  <div
                    key={entry.playerId}
                    ref={setRowRef(entry.playerId)}
                    className={classes.join(' ')}
                    data-testid="leinwand-row"
                    style={{ height: rowH, gridTemplateColumns: columns, columnGap: gap }}
                  >
                    <span style={{ textAlign: 'center', fontSize: rowH * 0.56 * fontScale, fontWeight: 900, fontStyle: 'italic', color: 'var(--lw-text-2)' }}>
                      {place}
                    </span>
                    <span
                      style={{
                        fontSize: rowH * 0.6 * fontScale,
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.playerName}
                    </span>
                    <span
                      style={{
                        textAlign: 'right',
                        paddingRight: 14,
                        fontSize: rowH * 0.66 * fontScale,
                        fontWeight: 900,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {entry.score}
                    </span>
                    {Array.from({ length: MAX_GAMES }, (_, col) => {
                      const score = games[col]
                      if (score === undefined) return <span key={col} />
                      return (
                        <span
                          key={col}
                          className={`lw-cell${col < entry.gamesCounted ? ' counted' : ''}`}
                          style={{ height: rowH * 0.72, fontSize: rowH * 0.46 * fontScale }}
                        >
                          {score}
                        </span>
                      )
                    })}
                    <span style={{ fontSize: rowH * 0.34 * fontScale, color: 'var(--lw-muted)', fontWeight: 700, whiteSpace: 'nowrap', textAlign: 'right' }}>
                      {entry.gamesPlayed} {entry.gamesPlayed === 1 ? 'Spiel' : 'Spiele'}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function EmptyNote({ text }: { text: string }) {
  return <p style={{ margin: '80px 0 0', textAlign: 'center', fontSize: 54, fontWeight: 700, color: 'var(--lw-muted)' }}>{text}</p>
}

/**
 * Schrittweises Blättern (P4-03): alle `seconds` um `step` Zeilen weiter,
 * am Ende kurz stehen bleiben, dann (mit Überblendung) wieder bei Platz 1.
 * Pause hält an der aktuellen Stelle. `focusRow` (Spotlight) springt so,
 * dass diese Zeile sichtbar ist, und bleibt dort einen Schritt stehen.
 */
function useStepScroll({
  maxOffset,
  step,
  seconds,
  paused,
  focusRow,
}: {
  maxOffset: number
  step: number
  seconds: number
  paused: boolean
  focusRow: { row: number; at: number } | null
}) {
  const [offset, setOffset] = useState(0)
  const [fading, setFading] = useState(false)
  const holdRef = useRef(0)

  // Liste kürzer geworden → nicht hinter dem Ende stehen.
  useEffect(() => {
    setOffset((o) => Math.min(o, maxOffset))
  }, [maxOffset])

  useEffect(() => {
    if (!focusRow) return
    holdRef.current = 1
    setOffset(Math.max(0, Math.min(maxOffset, focusRow.row - 2)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRow?.at])

  useEffect(() => {
    if (paused || maxOffset === 0) return
    const timer = setInterval(() => {
      if (holdRef.current > 0) {
        holdRef.current -= 1
        return
      }
      setOffset((o) => {
        if (o >= maxOffset) {
          // Ende erreicht und eine Runde gestanden → zurück zu Platz 1.
          setFading(true)
          setTimeout(() => setFading(false), 450)
          return 0
        }
        const next = Math.min(maxOffset, o + step)
        // Am Ende einen zusätzlichen Schritt stehen bleiben.
        if (next >= maxOffset) holdRef.current = 1
        return next
      })
    }, seconds * 1000)
    return () => clearInterval(timer)
  }, [paused, maxOffset, step, seconds])

  return { offset: Math.min(offset, maxOffset), fading }
}

/**
 * Spotlight (P4-04): wer durch ein beendetes Spiel neu in die Finalplätze
 * kommt, wird kurz gold hervorgehoben (kein Dauereffekt).
 */
function useFinalSpotlight(sorted: LeaderboardEntry[], finalPlaces: number) {
  const [ids, setIds] = useState<Set<string>>(new Set())
  const [focusRow, setFocusRow] = useState<{ row: number; at: number } | null>(null)
  const prevRanks = useRef<Map<string, number> | null>(null)
  const key = sorted.map((e) => `${e.playerId}:${e.score}`).join(',')

  useEffect(() => {
    const before = prevRanks.current
    // Erst vergleichen, wenn eine Rangliste da war (sonst wäre beim ersten Laden jeder „aufgestiegen“).
    if (before === null && sorted.length === 0) return
    const ranks = new Map(sorted.map((e, i) => [e.playerId, i + 1]))
    prevRanks.current = ranks
    if (!before) return
    const risen = sorted
      .map((e, i) => ({ id: e.playerId, rank: i + 1 }))
      .filter(({ id, rank }) => rank <= finalPlaces && (before.get(id) === undefined || before.get(id)! > finalPlaces))
    if (risen.length === 0) return
    setIds(new Set(risen.map((r) => r.id)))
    setFocusRow({ row: risen[0].rank - 1, at: Date.now() })
    const timer = setTimeout(() => setIds(new Set()), 6500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, finalPlaces])

  return { ids, focusRow }
}

/**
 * Platzwechsel gleiten (FLIP): eine Zeile, die nach einem beendeten Spiel
 * den Platz wechselt, rutscht von der alten an die neue Stelle.
 */
function useRowFlip(orderKey: string) {
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const prevTops = useRef<Map<string, number>>(new Map())

  useLayoutEffect(() => {
    const nextTops = new Map<string, number>()
    rowRefs.current.forEach((el, id) => nextTops.set(id, el.offsetTop))
    const moved: HTMLDivElement[] = []
    rowRefs.current.forEach((el, id) => {
      const before = prevTops.current.get(id)
      const after = nextTops.get(id)
      if (before === undefined || after === undefined || before === after) return
      el.style.transition = 'none'
      el.style.transform = `translateY(${before - after}px)`
      moved.push(el)
    })
    if (moved.length > 0) {
      requestAnimationFrame(() => {
        for (const el of moved) {
          el.style.transition = 'transform 0.9s cubic-bezier(0.34, 1.3, 0.64, 1)'
          el.style.transform = ''
        }
      })
    }
    prevTops.current = nextTops
  }, [orderKey])

  return (id: string) => (el: HTMLDivElement | null) => {
    if (el) rowRefs.current.set(id, el)
    else rowRefs.current.delete(id)
  }
}

// ---------------------------------------------------------------------------
// Welcome (P4-31; Gestaltung erste Fassung zur Abstimmung, P4-30)
// ---------------------------------------------------------------------------

function WelcomeView({ eventId, info, output, customerLogo }: { eventId: string; info: LeinwandInfo | null; output: 'TV' | 'Beamer'; customerLogo: string | null }) {
  const [page, setPage] = useState(0)
  const [videoFailed, setVideoFailed] = useState<string | null>(null)
  useEffect(() => {
    const timer = setInterval(() => setPage((p) => (p + 1) % 2), WELCOME_PAGE_MS)
    return () => clearInterval(timer)
  }, [])

  if (!info) return null
  // E-46: hochgeladenes Welcome-Video in Endlosschleife; ohne (oder bei Fehler) die Ersatzanzeige.
  const version = info.welcomeVideoVersion
  if (version && videoFailed !== version) {
    return (
      <video
        key={version}
        src={api.welcomeVideoUrl(eventId, version)}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        data-testid="welcome-video"
        onError={() => setVideoFailed(version)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', background: '#000' }}
      />
    )
  }
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div className="lw-stripe" />
      <div key={page} className="lw-welcome-page" data-testid={`welcome-page-${page + 1}`} style={{ top: 10, bottom: 10 }}>
        {page === 0 ? <WelcomePage info={info} output={output} customerLogo={customerLogo} /> : <WayToFinalPage info={info} output={output} customerLogo={customerLogo} />}
      </div>
      <div className="lw-stripe" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} />
    </div>
  )
}

function formatEventDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function WelcomePage({ info, output, customerLogo }: { info: LeinwandInfo; output: 'TV' | 'Beamer'; customerLogo: string | null }) {
  const subline = [formatEventDate(info.eventDate), info.location].filter(Boolean).join(' · ')
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34, textAlign: 'center', padding: '0 120px' }}>
      <LpdLogo output={output} height={150} />
      <h1 className="lw-title" style={{ fontSize: 150 }}>
        HERZLICH WILLKOMMEN
      </h1>
      <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.05, color: 'var(--lw-text)' }}>{info.eventName}</div>
      {subline && <div style={{ fontSize: 46, fontWeight: 700, color: 'var(--lw-muted)' }}>{subline}</div>}
      {customerLogo && (
        <div style={{ marginTop: 14 }}>
          <CustomerLogo src={customerLogo} height={210} width={520} />
        </div>
      )}
    </div>
  )
}

function WayToFinalPage({ info, output, customerLogo }: { info: LeinwandInfo; output: 'TV' | 'Beamer'; customerLogo: string | null }) {
  const modeName = info.mode === 'X01' ? 'X01' : 'HIGHSCORE'
  const steps: { title: string; text: string }[] = [
    {
      title: modeName,
      text: info.rounds ? `${info.rounds} Runden × 3 Darts – so viele Punkte wie möglich` : '3 Darts pro Runde',
    },
    { title: 'SO OFT DU MÖCHTEST', text: 'Spiel so viele Runden, wie du willst' },
    {
      title: info.bestOf ? `DEINE BESTEN ${info.bestOf} ZÄHLEN` : 'ALLE SPIELE ZÄHLEN',
      text: info.bestOf ? `Die Summe deiner ${info.bestOf} besten Spiele ergibt deinen Platz` : 'Die Summe aller Spiele ergibt deinen Platz',
    },
    { title: `TOP ${info.finalPlaces} INS FINALE`, text: 'Im Finale geht es im K.O.-Modus um den Sieg' },
  ]
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '40px 140px 46px' }}>
      <h1 className="lw-title" style={{ fontSize: 116, textAlign: 'center' }}>
        DEIN WEG INS FINALE
      </h1>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 }}>
        {steps.map((step, i) => (
          <div key={step.title} className="lw-step">
            <div className="lw-step-num">
              <span style={{ transform: 'skewX(8deg)' }}>{i + 1}</span>
            </div>
            <div>
              <div style={{ fontSize: 70, fontWeight: 900, fontStyle: 'italic', lineHeight: 1, color: 'var(--lw-text)' }}>{step.title}</div>
              <div style={{ fontSize: 42, fontWeight: 700, color: 'var(--lw-muted)', marginTop: 6 }}>{step.text}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <LpdLogo output={output} height={80} />
        <div style={{ fontSize: 40, fontWeight: 800, color: 'var(--lw-text-2)', textAlign: 'center' }}>{info.eventName}</div>
        <CustomerLogo src={customerLogo} height={100} width={270} />
      </div>
    </div>
  )
}

function HighlightOverlay({ playerName, score }: { playerName: string; score: number }) {
  return (
    <div
      className="lpd-pop-in"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
        background: 'rgba(5, 6, 8, 0.94)',
        zIndex: 10,
      }}
    >
      <p className="lpd-pulse" style={{ fontSize: 300, fontWeight: 900, fontStyle: 'italic', margin: 0, color: '#f4c52d', lineHeight: 1 }}>
        {score}!
      </p>
      <p style={{ fontSize: 110, fontWeight: 800, margin: 0, color: '#f3f5f7' }}>{playerName}</p>
    </div>
  )
}
