import { useEffect, useState } from 'react'
import { api, type KoGame, type KoRound, type Report, type ReportPlayerGames } from './api'
import lpdHell from './assets/lpd-hell.png'
import lpdDunkel from './assets/lpd-dunkel.png'
import emoClaim from './assets/emo-claim.png'
import { podiumOf } from './LeinwandCeremony'
import { LogoBadge } from './LogoBadge'
import { parseLogoStyle } from './logoAnalysis'

/**
 * Kunden-PDF „Ihr Abend“ (Paket 6, P6-10 bis P6-13) – Aufbau und
 * Formulierungen nach dem freigegebenen Muster (docs/assets/Kunden-PDF-Muster-gen.py,
 * Darts-Night-2026_Ihr-Abend.pdf). Die Seite öffnet sich über ?bericht=<eventId>
 * (Turnierleitung, angemeldet) und mit &print=1 gleich den Druckdialog:
 * „Als PDF speichern“ übernimmt den Dateinamen aus dem Seitentitel.
 * Die Ablage im Drive-Ordner kommt mit P1-07.
 */
export function ReportView({ eventId }: { eventId: string }) {
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)
  const autoPrint = new URLSearchParams(window.location.search).get('print') === '1'

  useEffect(() => {
    api
      .getReport(eventId)
      .then((r) => {
        setReport(r)
        document.title = fileName(r.eventName)
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
  }, [eventId])

  useEffect(() => {
    if (!report || !autoPrint) return
    let cancelled = false
    // Erst drucken, wenn Schriften und Bilder geladen sind.
    const images = Array.from(document.images).map((img) => (img.complete ? Promise.resolve() : new Promise((res) => img.addEventListener('load', res, { once: true }))))
    Promise.all([document.fonts.ready, ...images]).then(() => {
      if (!cancelled) setTimeout(() => window.print(), 300)
    })
    return () => {
      cancelled = true
    }
  }, [report, autoPrint])

  if (error) return <p style={{ padding: 40, color: '#d0103a', fontFamily: 'var(--lpd-font-text)' }}>{error === 'Nicht angemeldet' ? 'Bitte zuerst in der Turnierleitung anmelden.' : error}</p>
  if (!report) return <p style={{ padding: 40, fontFamily: 'var(--lpd-font-text)' }}>Bericht wird erstellt …</p>

  const customerLogo = report.hasLogo ? api.logoUrl(eventId, report.logoVersion) : null
  const pages = buildPages(report)
  return (
    <div className="rpt">
      <style>{REPORT_CSS}</style>
      {!autoPrint && (
        <div className="rpt-toolbar">
          <button type="button" className="primary" onClick={() => window.print()}>
            Als PDF speichern / drucken
          </button>
          <span>Dateiname: {fileName(report.eventName)}.pdf</span>
        </div>
      )}
      <TitlePage report={report} customerLogo={customerLogo} />
      {pages.map((page, i) => (
        <InnerPage key={i} no={i + 2} report={report} customerLogo={customerLogo}>
          {page}
        </InnerPage>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

/** z. B. „Darts Night 2026“ → „Darts-Night-2026_Ihr-Abend“ (P6-10). */
export function fileName(eventName: string) {
  const ascii = eventName
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${ascii || 'Event'}_Ihr-Abend`
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' })
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
const fmtNum = (n: number) => n.toLocaleString('de-DE')

function twoLines(name: string): string[] {
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length < 2) return [name]
  let best = 1
  let diff = Infinity
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (d < diff) {
      diff = d
      best = i
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

const GROUP_WORDS: Record<number, string> = { 3: 'Dreiergruppen', 4: 'Vierergruppen', 5: 'Fünfergruppen', 6: 'Sechsergruppen' }

/** Satz für den Ablauf der K.O.-Phase (wie im Muster). */
function koLead(report: Report): string {
  const rounds = report.ko.rounds
  if (rounds.length === 0) return ''
  const first = rounds[0]
  const sizes = first.games.map((g) => g.slots.length)
  const oneOnOne = sizes.every((s) => s === 2)
  const parts: string[] = [`Die besten ${first.players} der Vorrunde.`]
  if (oneOnOne) parts.push(`${first.name} 1 gegen 1${first.bestOf > 1 ? ` im Best of ${first.bestOf}` : ''}`)
  else {
    const size = Math.max(...sizes)
    parts.push(`${first.name} in ${GROUP_WORDS[size] ?? `Gruppen à ${size}`} (die besten ${first.advancePerGame} kommen weiter)`)
  }
  const later = rounds.slice(1)
  const bestOf = Math.max(1, ...later.map((r) => r.bestOf))
  const legWord = bestOf > 1 || first.bestOf > 1 ? 'Satz' : 'Spiel'
  let text = parts.join(' ')
  if (later.length > 0) text += `, danach 1 gegen 1${bestOf > 1 ? ` im Best of ${bestOf}` : ''}`
  text += `, je ${legWord} ${first.rounds} Runden à 3 Darts.`
  return text
}

// ---------------------------------------------------------------------------
// Seitenrahmen
// ---------------------------------------------------------------------------

function TitlePage({ report, customerLogo }: { report: Report; customerLogo: string | null }) {
  const podium = podiumOf(report.ko)
  const lines = twoLines(report.eventName)
  const pod = (place: number, names: string[], h: number, c1: string, c2: string, fz: number) => (
    <div style={{ width: '52mm', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2mm' }}>
      <div style={{ fontFamily: 'var(--lpd-font)', fontWeight: 900, textTransform: 'uppercase', fontSize: `${names.length > 1 ? fz - 3 : fz}pt`, color: c1, textAlign: 'center', lineHeight: 1.1 }}>
        {names.length ? names.map((n) => <div key={n}>{n}</div>) : '—'}
      </div>
      <div style={{ width: '52mm', height: `${h}mm`, borderRadius: '2mm 2mm 0 0', background: `linear-gradient(180deg,${c1},${c2})`, display: 'flex', justifyContent: 'center', paddingTop: '3mm', fontFamily: 'var(--lpd-font)', fontSize: '34pt', fontWeight: 900, fontStyle: 'italic', color: 'rgba(0,0,0,.28)' }}>
        {place}
      </div>
    </div>
  )
  return (
    <section className="rpt-page" style={{ background: '#07080b', color: '#fff', padding: 0 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 78%,#2e2209 0%,#0b0a08 50%,#030405 100%)' }} />
      <div className="rpt-stripe" />
      <div style={{ position: 'relative', padding: '20mm 16mm 0', display: 'flex', justifyContent: 'center', gap: '14mm', alignItems: 'center' }}>
        {customerLogo && (
          <LogoBadge src={customerLogo} style={parseLogoStyle(report.logoStyle)} height={86} maxWidth={300} />
        )}
        <img src={lpdHell} alt="Let's Play Darts" style={{ height: '24mm' }} />
      </div>
      <div style={{ position: 'relative', textAlign: 'center', marginTop: '16mm' }}>
        <div style={{ fontFamily: 'var(--lpd-font)', fontSize: '26pt', fontWeight: 900, fontStyle: 'italic', color: '#f4c52d', letterSpacing: '.01em' }}>Was für ein Abend!</div>
        <img src={emoClaim} alt="Emotions for all" style={{ height: '15mm', marginTop: '1mm' }} />
        <div style={{ fontFamily: 'var(--lpd-font)', fontSize: '44pt', lineHeight: 0.95, fontWeight: 900, fontStyle: 'italic', textTransform: 'uppercase', marginTop: '5mm', color: '#eef1f4', textShadow: '0 .6mm 0 #8d939b' }}>
          {lines.map((l) => (
            <div key={l}>{l}</div>
          ))}
        </div>
        <div style={{ fontSize: '11pt', color: '#c9d1d9', marginTop: '5mm' }}>
          {[report.customerName, fmtDate(report.eventDate), report.location].filter(Boolean).join(' · ')}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '46mm', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '2.5mm' }}>
        {pod(2, podium.second ? [podium.second] : [], 42, '#e6e9ec', '#7b828a', 14)}
        {pod(1, podium.first ? [podium.first] : [], 62, '#f7d55a', '#a97c0c', 17)}
        {pod(3, podium.third, 30, '#e0a773', '#7a4a22', 13)}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '22mm', textAlign: 'center', fontSize: '10pt', color: '#a3adb7' }}>
        {report.participants} Teilnehmer · {fmtNum(report.games)} Spiele · {report.oneEighties}× 180 · Danke für einen großartigen Abend!
      </div>
    </section>
  )
}

function InnerPage({ no, report, customerLogo, children }: { no: number; report: Report; customerLogo: string | null; children: React.ReactNode }) {
  return (
    <section className="rpt-page">
      <div className="rpt-stripe" />
      <div className="rpt-hdr">
        {customerLogo ? <LogoBadge src={customerLogo} style={parseLogoStyle(report.logoStyle)} height={26} maxWidth={150} onLight /> : <span style={{ width: '40mm' }} />}
        <span style={{ fontWeight: 600, color: '#4a525b' }}>{report.eventName} · Was für ein Abend!</span>
        <img src={lpdDunkel} alt="Let's Play Darts" />
      </div>
      {children}
      <div className="rpt-foot">
        <span style={{ display: 'flex', alignItems: 'center', gap: '2.5mm' }}>
          <span style={{ display: 'inline-flex', gap: '.8mm' }}>
            <i className="rpt-dot" style={{ background: '#0b5a1e' }} />
            <i className="rpt-dot" style={{ background: '#f4ad00' }} />
            <i className="rpt-dot" style={{ background: '#d0103a' }} />
          </span>
          <b style={{ color: '#1a1d21', fontWeight: 800 }}>Let’s Play Darts</b>
          <span style={{ color: '#d0103a', fontStyle: 'italic', fontWeight: 700 }}>Emotions for all</span>
          <span style={{ color: '#6b737c' }}>· letsplaydarts.de</span>
        </span>
        <span className="rpt-pageno">{no}</span>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Kapitel (P6-13)
// ---------------------------------------------------------------------------

function buildPages(report: Report): React.ReactNode[] {
  const pages: React.ReactNode[] = []
  if (report.ko.rounds.length > 0) pages.push(...koPages(report))
  pages.push(<MomentsPage key="moments" report={report} />)
  pages.push(...rankingPages(report))
  pages.push(...allGamesPages(report))
  return pages
}

function H1({ small, children }: { small: string; children: React.ReactNode }) {
  return (
    <h1 className="rpt-h1">
      <small>{small}</small>
      {children}
    </h1>
  )
}

// ---- Der Weg zum Pokal ----

function PlayerLine({ name, rank, win, extra }: { name: string; rank: number | null; win: boolean; extra: string | number }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '2mm', fontWeight: win ? 800 : 500, color: win ? '#7a5a00' : '#3a4048' }}>
      <span>
        {win ? '🏆 ' : ''}
        {name} {rank ? <span style={{ color: '#9aa1a8', fontWeight: 500 }}>#{rank}</span> : null}
      </span>
      <span className="num">{extra}</span>
    </div>
  )
}

function GameCard({ report, round, game, isFinal }: { report: Report; round: KoRound; game: KoGame; isFinal: boolean }) {
  const legs = report.koLegs.filter((l) => l.koGameId === game.id).sort((a, b) => a.legNumber - b.legNumber)
  const slots = game.slots.filter((s) => s.playerId)
  const order = game.result.length ? game.result : slots.map((s) => s.playerId!)
  const nameOf = (id: string) => slots.find((s) => s.playerId === id)?.name ?? '?'
  const rankOf = (id: string) => slots.find((s) => s.playerId === id)?.seedRank ?? null
  const title = game.isThirdPlace ? '3rd Place' : isFinal ? 'FINAL' : `${round.name} · ${game.label}${game.boardNumber ? ` · Board ${game.boardNumber}` : ''}`
  const highlight = isFinal && !game.isThirdPlace

  if (game.slots.length === 2) {
    // 1 gegen 1: Satzstand und Einzelsätze, Gewinner oben.
    const wins = new Map(game.legWins.map((w) => [w.playerId, w.wins]))
    const single = game.bestOf === 1
    const scoreOf = (id: string, leg = legs[legs.length - 1]) => leg?.scores.find((s) => s.playerId === id)?.total ?? 0
    const [a, b] = order
    return (
      <div className="rpt-card" style={highlight ? { border: '.6mm solid #c9960f', background: '#fffaf0' } : undefined}>
        <div className="k" style={{ marginBottom: '1.2mm' }}>{title}</div>
        {[a, b].filter(Boolean).map((id, i) => (
          <PlayerLine key={id} name={nameOf(id)} rank={rankOf(id)} win={game.decided && i === 0} extra={single ? scoreOf(id) : (wins.get(id) ?? 0)} />
        ))}
        {!single && legs.length > 0 && (
          <div style={{ fontSize: '7pt', color: '#8a929b', marginTop: '1mm' }}>Sätze: {legs.map((l) => `${scoreOf(a, l)}:${scoreOf(b, l)}`).join(' · ')}</div>
        )}
      </div>
    )
  }

  // Gruppe: Punkte, Weitergekommene oben mit 🏆.
  const leg = legs[legs.length - 1]
  return (
    <div className="rpt-card" style={highlight ? { border: '.6mm solid #c9960f', background: '#fffaf0' } : undefined}>
      <div className="k" style={{ marginBottom: '1.2mm' }}>{title}</div>
      {order.map((id, i) => (
        <PlayerLine key={id} name={nameOf(id)} rank={rankOf(id)} win={game.decided && i < game.advance} extra={leg?.scores.find((s) => s.playerId === id)?.total ?? ''} />
      ))}
    </div>
  )
}

function koPages(report: Report): React.ReactNode[] {
  const rounds = report.ko.rounds
  const lastNo = rounds.length
  // Seitenumbruch nach Platzbedarf: Kartenzeile ≈ 2,6 + 1,2 je Spieler, Seite ≈ 80 Einheiten (2 Spalten).
  type Block = { round: KoRound; games: KoGame[]; units: number }
  const blocks: Block[] = rounds.map((r) => ({
    round: r,
    games: r.games,
    units: 4 + Math.ceil(r.games.length / 2) * (2.6 + Math.max(...r.games.map((g) => g.slots.length)) * 1.2),
  }))
  const pages: React.ReactNode[] = []
  let current: Block[] = []
  let used = 14
  const flush = (first: boolean) => {
    if (current.length === 0) return
    const content = current
    pages.push(
      <div key={`ko-${pages.length}`}>
        {first ? (
          <>
            <H1 small="K.O.-PHASE">Der Weg zum Pokal</H1>
            <p className="rpt-lead">{koLead(report)}</p>
          </>
        ) : (
          <H1 small="K.O.-PHASE · FORTSETZUNG">Der Weg zum Pokal</H1>
        )}
        {content.map((b, i) => (
          <div key={b.round.number}>
            {(i > 0 || !first || b.round.number > 1) && (
              <div className="k" style={{ margin: '5mm 0 2mm', color: '#1a1d21', fontWeight: 800 }}>
                {b.round.number === lastNo && b.games.some((g) => g.isThirdPlace) ? '3rd Place & Final' : b.round.name}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3mm' }}>
              {[...b.games]
                .sort((x, y) => Number(y.isThirdPlace) - Number(x.isThirdPlace) || x.position - y.position)
                .map((g) => (
                  <GameCard key={g.id} report={report} round={b.round} game={g} isFinal={b.round.number === lastNo} />
                ))}
            </div>
          </div>
        ))}
      </div>,
    )
    current = []
    used = 8
  }
  let first = true
  for (const b of blocks) {
    if (current.length > 0 && used + b.units > 80) {
      flush(first)
      first = false
    }
    current.push(b)
    used += b.units
  }
  flush(first)
  return pages
}

// ---- Die großen Momente ----

function MomentsPage({ report }: { report: Report }) {
  const tiles: [string, string | number][] = [
    ['Teilnehmer', report.participants],
    ['Spiele', fmtNum(report.games)],
    ['Aufnahmen', fmtNum(report.throws)],
    ['180er', report.oneEighties],
    ['Ø Spiel', report.averageGame],
    ['Boards', report.boards],
  ]
  const time = report.firstGameAt && report.lastGameAt ? `Spielzeit ${fmtTime(report.firstGameAt)}–${fmtTime(report.lastGameAt)} Uhr · ` : ''
  const format = `${report.mode === 'X01' ? 'X01' : 'Highscore'}${report.rounds ? `, ${report.rounds} Runden à 3 Darts` : ''}${report.bestOf ? `, die besten ${report.bestOf} Spiele zählen` : ', alle Spiele zählen'}.`
  return (
    <div>
      <H1 small="REKORDE &amp; ZAHLEN">Die großen Momente</H1>
      <p className="rpt-lead">
        {time}
        {format}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '3mm' }}>
        {tiles.map(([k, v]) => (
          <div key={k} className="rpt-card">
            <div className="k">{k}</div>
            <div className="v">{v}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3mm', marginTop: '5mm' }}>
        {report.highestGame && (
          <div className="rpt-card" style={{ border: '.6mm solid #c9960f', background: '#fffaf0' }}>
            <div className="k">Höchstes Ergebnis (ein Spiel)</div>
            <div className="v">{report.highestGame.score} Punkte</div>
            <div>{report.highestGame.playerName}</div>
          </div>
        )}
        {report.highestThrow && (
          <div className="rpt-card" style={{ border: '.6mm solid #c9960f', background: '#fffaf0' }}>
            <div className="k">Höchster Wurf</div>
            <div className="v">
              {report.highestThrow.score} · {report.highestThrow.count}×
            </div>
            <div>
              zuerst: {report.highestThrow.playerName} ({fmtTime(report.highestThrow.at)} Uhr)
            </div>
          </div>
        )}
      </div>
      <div className="k" style={{ margin: '6mm 0 2mm', color: '#1a1d21', fontWeight: 800 }}>
        Alle 180er
      </div>
      {report.oneEightyList.length === 0 ? (
        <p style={{ fontSize: '9pt', color: '#6b737c' }}>An diesem Abend fiel keine 180.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Spieler</th>
              <th>Board</th>
              <th className="num">Uhrzeit</th>
            </tr>
          </thead>
          <tbody>
            {report.oneEightyList.slice(0, 30).map((t, i) => (
              <tr key={i}>
                <td>{i + 1}.</td>
                <td>{t.playerName}</td>
                <td>Board {t.boardNumber}</td>
                <td className="num">{fmtTime(t.at)} Uhr</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

// ---- Alle Heldinnen und Helden ----

function rankingPages(report: Report): React.ReactNode[] {
  const PER = 34
  const fin = report.finalPlaces
  const pages: React.ReactNode[] = []
  for (let start = 0; start < report.ranking.length || start === 0; start += PER) {
    const rows = report.ranking.slice(start, start + PER)
    pages.push(
      <div key={`rank-${start}`}>
        {start === 0 ? (
          <>
            <H1 small="RANGLISTE VORRUNDE">Alle Heldinnen und Helden</H1>
            <p className="rpt-lead">
              {report.bestOf ? `Gewertet werden die besten ${report.bestOf} Spiele.` : 'Gewertet werden alle Spiele.'} Gelb hinterlegt: Finalplätze 1–{fin}, rote Linie = Finallinie.
            </p>
          </>
        ) : (
          <H1 small="RANGLISTE VORRUNDE · FORTSETZUNG">Alle Heldinnen und Helden</H1>
        )}
        <table>
          <thead>
            <tr>
              <th className="num">Platz</th>
              <th>Name</th>
              <th className="num">Gesamt</th>
              <th className="num">{report.bestOf ? `Beste ${report.bestOf}` : 'Spiele (Punkte)'}</th>
              <th className="num">Spiele</th>
            </tr>
          </thead>
          <tbody>
            {rows.flatMap((r) => {
              const out = [
                <tr key={r.rank} className={`${r.rank <= fin ? 'fin' : ''} ${r.rank === fin && report.ranking.length > fin ? 'cut' : ''}`}>
                  <td className="num" style={{ width: '9mm', fontWeight: 800 }}>
                    {r.rank}.
                  </td>
                  <td>{r.name}</td>
                  <td className="num" style={{ fontWeight: 900 }}>
                    {r.total}
                  </td>
                  <td className="num g">{r.best.join(' · ')}</td>
                  <td className="num" style={{ color: '#6b737c' }}>
                    {r.games}
                  </td>
                </tr>,
              ]
              if (r.rank === fin && report.ranking.length > fin)
                out.push(
                  <tr key={`cut-${r.rank}`} className="cutlbl">
                    <td />
                    <td colSpan={4}>▲ FINALLINIE – Plätze 1–{fin} spielen die K.O.-Runde</td>
                  </tr>,
                )
              return out
            })}
          </tbody>
        </table>
      </div>,
    )
    if (report.ranking.length === 0) break
  }
  return pages
}

// ---- Jeder Wurf zählt ----

function allGamesPages(report: Report): React.ReactNode[] {
  const CPL = 10
  const chunks: ReportPlayerGames[][] = []
  let cur: ReportPlayerGames[] = []
  let used = 0
  let budget = 24
  for (const p of report.allGames) {
    const lines = Math.max(1, Math.ceil(p.games.length / CPL))
    if (cur.length && used + lines > budget) {
      chunks.push(cur)
      cur = []
      used = 0
      budget = 28
    }
    cur.push(p)
    used += lines
  }
  if (cur.length) chunks.push(cur)
  return chunks.map((ch, ci) => (
    <div key={`all-${ci}`}>
      {ci === 0 ? (
        <>
          <H1 small="ALLE SPIELE ALLER SPIELER">Jeder Wurf zählt</H1>
          <p className="rpt-lead">
            Alphabetisch nach Nachname, in Spielreihenfolge. <span className="chip b">Gold</span> = gewertete Spiele
            {report.bestOf ? ` (beste ${report.bestOf})` : ''}. Viele Spiele laufen in mehreren Zeilen weiter.
          </p>
        </>
      ) : (
        <H1 small="ALLE SPIELE ALLER SPIELER · FORTSETZUNG">Jeder Wurf zählt</H1>
      )}
      <table style={{ fontSize: '8pt', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: '10mm' }} />
          <col style={{ width: '44mm' }} />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th className="num">Platz</th>
            <th>Name</th>
            <th>Ergebnisse</th>
          </tr>
        </thead>
        <tbody>
          {ch.map((p) => (
            <tr key={p.playerId}>
              <td className="num" style={{ fontWeight: 800, verticalAlign: 'top' }}>
                {p.rank ? `${p.rank}.` : ''}
              </td>
              <td style={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                {p.name}
                <div style={{ fontSize: '6.5pt', color: '#8a929b' }}>
                  {p.games.length} {p.games.length === 1 ? 'Spiel' : 'Spiele'}
                </div>
              </td>
              <td style={{ lineHeight: 1.55 }}>
                {p.games.map((g, i) => (
                  <span key={i} className={`chip${g.counted ? ' b' : ''}`}>
                    {g.score}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ))
}

// ---------------------------------------------------------------------------
// Druckvorlage (A4, wie im Muster; Schrift Barlow statt Inter)
// ---------------------------------------------------------------------------

const REPORT_CSS = `
@page { size: A4; margin: 0 }
html, body { background: #e9ecef !important; }
@media print { html, body { background: #fff !important } .rpt-toolbar { display: none !important } .rpt-page { margin: 0 !important; box-shadow: none !important } }
.rpt { font-family: var(--lpd-font-text); color: #1a1d21; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.rpt * { box-sizing: border-box }
.rpt-toolbar { position: sticky; top: 0; z-index: 5; display: flex; gap: 16px; align-items: center; justify-content: center; padding: 10px; background: #101418; color: #c9cfd5; font-size: 13px }
.rpt-page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; break-after: page; padding: 22mm 16mm 18mm; background: #fff; margin: 8mm auto; box-shadow: 0 2px 14px rgba(0,0,0,.25) }
.rpt-stripe { position: absolute; left: 0; right: 0; top: 0; height: 3mm; background: linear-gradient(90deg,#0b5a1e 0 33.3%,#f4ad00 33.3% 66.6%,#d0103a 66.6%) }
.rpt-hdr { position: absolute; top: 8mm; left: 16mm; right: 16mm; display: flex; justify-content: space-between; align-items: center; font-size: 8.5pt; color: #6b737c }
.rpt-hdr img { height: 9mm }
.rpt-foot { position: absolute; bottom: 7mm; left: 16mm; right: 16mm; display: flex; justify-content: space-between; align-items: center; font-size: 8.5pt; padding-top: 2.5mm; border-top: .6mm solid transparent; border-image: linear-gradient(90deg,#0b5a1e 0 33.3%,#f4ad00 33.3% 66.6%,#d0103a 66.6%) 1 }
.rpt-dot { width: 2.2mm; height: 2.2mm; border-radius: 50%; display: inline-block }
.rpt-pageno { min-width: 9mm; height: 6mm; padding: 0 2mm; border-radius: 1.5mm; background: #f4c52d; color: #14110a; font-weight: 900; display: inline-flex; align-items: center; justify-content: center }
.rpt-h1 { font-family: var(--lpd-font); font-weight: 900; font-style: italic; text-transform: uppercase; font-size: 30pt; margin: 0 0 2mm; letter-spacing: -.005em; line-height: 1 }
.rpt-h1 small { display: block; font-family: var(--lpd-font-text); font-size: 10pt; font-style: normal; font-weight: 600; color: #b08a10; letter-spacing: .18em; margin-bottom: 1mm }
.rpt-lead { font-size: 10pt; color: #4a525b; margin: 0 0 6mm }
.rpt table { border-collapse: collapse; width: 100%; font-size: 8.6pt }
.rpt th { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .06em; color: #6b737c; text-align: left; border-bottom: .5mm solid #c9960f; padding: 1.4mm 1.5mm }
.rpt td { padding: 1.1mm 1.5mm; border-bottom: .2mm solid #eceef0 }
.rpt tr.fin td { background: #fdf6df }
.rpt tr.cut td { border-bottom: .9mm solid #d0103a }
.rpt tr.cutlbl td { padding: .4mm 1.5mm 1.2mm; border: none; color: #d0103a; font-size: 7pt; font-weight: 800; letter-spacing: .14em }
.rpt .num { text-align: right; font-variant-numeric: tabular-nums }
.rpt .g { color: #a87b00; font-weight: 800 }
.rpt .chip { display: inline-block; min-width: 9mm; text-align: center; padding: .4mm 1mm; margin: 0 .6mm .6mm 0; border-radius: 1mm; background: #f1f3f5; font-variant-numeric: tabular-nums }
.rpt .chip.b { background: #f4c52d; color: #14110a; font-weight: 800 }
.rpt-card { border: .3mm solid #dfe3e7; border-radius: 2.5mm; padding: 2.5mm 3mm; background: #fff; font-size: 9pt }
.rpt .k { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .08em; color: #6b737c }
.rpt .v { font-family: var(--lpd-font); font-size: 24pt; font-weight: 900; font-style: italic; line-height: 1.1 }
`
