import { useEffect, useState } from 'react'
import {
  api,
  LEINWAND_MAX_SECONDS,
  LEINWAND_MIN_SECONDS,
  type Announcement,
  type DashboardInfo,
  type EventDetail,
  type LeinwandStartValues,
  type LeinwandView,
  type Records,
  type Ticker,
} from './api'
import { openReport } from './KoPanel'
import { useServerOrigin } from './QrCode'
import { fillCountdown } from './tablet/Ticker'
import { DANGER, TEXT_FAINT, TEXT_MUTED, buttonStyle, panelHeadStyle, panelStyle, sectionHeadingStyle } from './theme'

const POLL_MS = 10000
const COUNTDOWN_TEXT = 'Ende der Vorrunde in {countdown}'

function runtime(fromIso: string | null, now: number): string {
  if (!fromIso) return '—'
  const minutes = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 60000))
  const h = Math.floor(minutes / 60)
  return h > 0 ? `${h} h ${minutes % 60} min` : `${minutes} min`
}

function Fact({ label, value, unit, testId }: { label: string; value: string; unit?: string; testId?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: '7rem' }} data-testid={testId}>
      <span style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: TEXT_FAINT }}>{label}</span>
      <span style={{ fontSize: '1.25rem', fontWeight: 800 }}>
        {value}
        {unit && <span style={{ fontSize: '0.8rem', fontWeight: 600, color: TEXT_MUTED }}> {unit}</span>}
      </span>
    </div>
  )
}

/**
 * Ergänzungen der Startseite (P3-02, P3-10, P3-12): Kopfzeile, Meldungen,
 * Durchsage, Leinwand-Steuerung, Kurzlinks und „Vorrunde beenden →
 * K.O.-Runde“. Board-Übersicht und Live-Rangliste (mit Finallinie)
 * stehen in den Dashboard-Reitern darunter.
 */
export function DashboardControls({
  event,
  onGoTo,
  onChanged,
}: {
  event: EventDetail
  onGoTo: (section: 'players' | 'tournaments') => void
  onChanged: () => void
}) {
  const [info, setInfo] = useState<DashboardInfo | null>(null)
  const [ticker, setTicker] = useState<Ticker | null>(null)
  const [records, setRecords] = useState<Records | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const tournament = event.tournaments[0]

  const load = () => {
    api.getDashboard(event.id).then(setInfo).catch(() => {})
    api.getTicker(event.id).then(setTicker).catch(() => {})
    api.getRecords(event.id).then(setRecords).catch(() => {})
  }

  useEffect(() => {
    load()
    const interval = setInterval(() => {
      load()
      setNow(Date.now())
    }, POLL_MS)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Kopfzeile */}
      <div style={{ ...panelStyle(), display: 'flex', flexWrap: 'wrap', gap: '1.4rem', padding: '0.9rem 1.1rem' }} data-testid="dashboard-facts">
        <Fact label="Spieler" value={String(info?.players ?? event.players.length)} />
        <Fact label="Boards" value={String(info?.boards ?? event.boards.length)} />
        <Fact label="Spiele" value={String(info?.gamesRunning ?? '—')} unit={info ? `laufen · ${info.gamesFinished} beendet` : undefined} />
        <Fact label="Laufzeit" value={runtime(info?.firstGameStartedAt ?? null, now)} testId="dashboard-runtime" />
        <Fact label="Backup" value="—" unit="(kommt mit P1-08)" />
        {/* P2-22: Rekorde des Abends */}
        <Fact label="Höchster Wurf" value={records?.highestThrow ? String(records.highestThrow.score) : '—'} unit={records?.highestThrow?.playerName} testId="record-throw" />
        <Fact label="Höchstes Ergebnis" value={records?.highestGame ? String(records.highestGame.score) : '—'} unit={records?.highestGame?.playerName} testId="record-game" />
        <Fact label="180er" value={String(records?.oneEighties ?? 0)} testId="record-180" />
      </div>

      {/* Meldungen nur bei Bedarf */}
      {info && info.technical.length > 0 && (
        <div style={{ ...panelStyle(), borderColor: '#d0103a' }} data-testid="technical-messages">
          <div style={panelHeadStyle()}>
            <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: '#ff8a8a' }}>Meldungen</h2>
            <span style={{ fontSize: '0.75rem', color: TEXT_FAINT }}>laufen auf allen Tablets, bis gelöst oder erledigt</span>
          </div>
          {info.technical.map((m) => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 1.1rem', borderTop: '1px solid #39424b' }}>
              <span>
                <strong>{m.text}</strong>
                <span style={{ color: TEXT_FAINT, fontSize: '0.8rem' }}> · Tablet getrennt seit {new Date(m.since).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
              </span>
              <button type="button" onClick={() => api.acknowledgeTechnicalMessage(event.id, m.id).then(load)}>
                Erledigt
              </button>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(22rem, 1fr))', gap: '1rem' }}>
        <AnnouncementPanel eventId={event.id} running={ticker?.announcement ?? null} onChanged={load} />
        <LeinwandControls eventId={event.id} />
      </div>

      {/* Kurzlinks + Vorrunde beenden */}
      <div style={{ ...panelStyle(), display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap', padding: '0.9rem 1.1rem' }}>
        <button type="button" onClick={() => onGoTo('players')}>
          Spieler &amp; Nachrücker
        </button>
        <button type="button" onClick={() => onGoTo('tournaments')}>
          Spiele &amp; Einstellungen
        </button>
        {/* P6-10: Kunden-PDF nach dem Event */}
        <button type="button" onClick={() => openReport(event.id)} data-testid="open-report">
          Kunden-PDF
        </button>
        <div style={{ marginLeft: 'auto' }}>
          {tournament && <EndQualificationButton eventId={event.id} status={tournament.status} tournamentId={tournament.id} onDone={() => { onChanged(); onGoTo('tournaments') }} />}
        </div>
      </div>
    </div>
  )
}

function AnnouncementPanel({ eventId, running, onChanged }: { eventId: string; running: Announcement | null; onChanged: () => void }) {
  const [text, setText] = useState('')
  const [targetAt, setTargetAt] = useState<string | null>(null)
  const [atTime, setAtTime] = useState('')
  const [inMinutes, setInMinutes] = useState('15')
  const [mode, setMode] = useState<'3x' | 'stay'>('3x')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const useAtTemplate = () => {
    if (!atTime) return
    setText(`Ende der Vorrunde um ${atTime} Uhr`)
    setTargetAt(null)
  }
  const useInTemplate = () => {
    const m = Number(inMinutes)
    if (!m || m < 1) return
    setText(COUNTDOWN_TEXT)
    setTargetAt(new Date(Date.now() + m * 60000).toISOString())
  }

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.startAnnouncement(eventId, { text, repeat: mode === '3x' ? 3 : null, targetAt: text.includes('{countdown}') ? targetAt : null })
      setText('')
      setTargetAt(null)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={panelStyle()} data-testid="announcement-panel">
      <div style={panelHeadStyle()}>
        <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Durchsage an alle Tablets</h2>
      </div>
      <div style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        {running && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', padding: '0.6rem 0.8rem', borderRadius: '0.5rem', border: '1px solid #f4c52d', background: 'rgba(244,197,45,0.08)' }} data-testid="announcement-running">
            <span>
              <span style={{ fontSize: '0.68rem', textTransform: 'uppercase', color: '#f4c52d', fontWeight: 700 }}>Läuft: </span>
              {fillCountdown(running.text, running.targetAt)}
              <span style={{ color: TEXT_FAINT, fontSize: '0.75rem' }}> · {running.repeat ? `${running.repeat}× durchlaufen` : 'bis Beenden'}</span>
            </span>
            <button type="button" onClick={() => api.endAnnouncement(eventId).then(onChanged)} data-testid="announcement-end">
              Beenden
            </button>
          </div>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={300}
          placeholder="Text der Durchsage …"
          style={{ resize: 'vertical' }}
          data-testid="announcement-text"
        />
        <div>
          <p style={sectionHeadingStyle()}>Vorlagen</p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.4rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem' }}>Ende der Vorrunde um</span>
            <input type="time" value={atTime} onChange={(e) => setAtTime(e.target.value)} style={{ width: '6.5rem' }} />
            <button type="button" style={buttonStyle('', 'secondary', 'sm')} onClick={useAtTemplate}>
              übernehmen
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.4rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem' }}>Ende der Vorrunde in</span>
            <input type="number" min="1" max="180" value={inMinutes} onChange={(e) => setInMinutes(e.target.value)} style={{ width: '4.5rem' }} />
            <span style={{ fontSize: '0.8rem' }}>Minuten (mit Countdown)</span>
            <button type="button" style={buttonStyle('', 'secondary', 'sm')} onClick={useInTemplate} data-testid="template-countdown">
              übernehmen
            </button>
          </div>
          {text.includes('{countdown}') && targetAt && (
            <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>Vorschau: {fillCountdown(text, targetAt)}</p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <input type="radio" checked={mode === '3x'} onChange={() => setMode('3x')} /> 3× durchlaufen
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <input type="radio" checked={mode === 'stay'} onChange={() => setMode('stay')} /> stehen lassen bis Beenden
          </label>
        </div>
        {error && <p style={{ color: DANGER, margin: 0, fontSize: '0.8rem' }}>{error}</p>}
        <button type="button" className="primary" disabled={busy || text.trim() === ''} onClick={send} style={{ alignSelf: 'flex-start' }} data-testid="announcement-send">
          {busy ? 'Wird gesendet …' : 'Durchsage senden'}
        </button>
      </div>
    </div>
  )
}

const VIEW_LABELS: Record<LeinwandView, string> = { welcome: 'Welcome', leaderboard: 'Rangliste', bracket: 'Turnierbaum', games: 'Spiele', ceremony: 'Siegersheet' }

/**
 * Leinwand-Steuerung (P3-02, Paket 4): „Leinwand zeigt“ (genau eine
 * Ansicht, P4-31/P5-11), Tempo 2–15 s, Schrittweite, Pause und Ausgabe
 * TV/Beamer (P4-03, P4-40). Wirkt sofort auf der Leinwand. Steht auf der
 * Startseite und im Reiter „Leinwand“.
 */
export function LeinwandControls({ eventId }: { eventId: string }) {
  const [values, setValues] = useState<LeinwandStartValues | null>(null)
  const [view, setView] = useState<LeinwandView>('welcome')
  // LAN-Adresse des Laptops (am Laptop selbst läuft die Turnierleitung auf localhost).
  const serverOrigin = useServerOrigin() ?? window.location.origin
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      api
        .getLeinwandSettings(eventId)
        .then((s) => {
          if (cancelled) return
          setValues({ output: s.output ?? 'TV', scrollSeconds: s.scrollSeconds ?? 8, scrollStepRows: s.scrollStepRows ?? 5, paused: s.paused ?? false })
          setView(s.view ?? 'welcome')
        })
        .catch(() => {})
    load()
    // Startseite und Reiter „Leinwand“ können beide offen sein – gleich halten.
    const timer = setInterval(load, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [eventId])

  const save = async (next: LeinwandStartValues) => {
    setValues(next)
    setError(null)
    try {
      await api.setLeinwandStartValues(eventId, next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const show = async (next: LeinwandView) => {
    setView(next)
    setError(null)
    try {
      await api.setLeinwandView(eventId, next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const label = { fontSize: '0.85rem', minWidth: '5.5rem' }

  return (
    <div style={panelStyle()} data-testid="leinwand-controls">
      <div style={panelHeadStyle()}>
        <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Leinwand-Steuerung</h2>
        <a href={`${window.location.origin}/?leinwand=${eventId}`} target="_blank" rel="noreferrer" style={{ fontSize: '0.78rem', color: TEXT_MUTED }}>
          Leinwand öffnen ↗
        </a>
      </div>
      {/* P1-11: feste Adresse für den Mini-PC – folgt immer dem aktiven Event. */}
      <p style={{ margin: 0, padding: '0.7rem 1.1rem 0', fontSize: '0.78rem', color: TEXT_MUTED }}>
        Feste Adresse für den Leinwand-PC (folgt immer dem aktiven Event):{' '}
        <code data-testid="leinwand-current-url" style={{ color: 'inherit', userSelect: 'all' }}>
          {serverOrigin}/?leinwand=current
        </code>
      </p>
      {values && (
        <div style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={label}>Leinwand zeigt</span>
            {(Object.keys(VIEW_LABELS) as LeinwandView[]).map((v) => (
              <button key={v} type="button" className={view === v ? 'primary' : undefined} onClick={() => show(v)} data-testid={`leinwand-view-${v}`}>
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={label}>Tempo</span>
            <button
              type="button"
              disabled={values.scrollSeconds >= LEINWAND_MAX_SECONDS}
              onClick={() => save({ ...values, scrollSeconds: Math.min(LEINWAND_MAX_SECONDS, values.scrollSeconds + 1) })}
              data-testid="leinwand-slower"
            >
              langsamer
            </button>
            <strong data-testid="leinwand-seconds" style={{ minWidth: '2.6rem', textAlign: 'center' }}>
              {values.scrollSeconds} s
            </strong>
            <button
              type="button"
              disabled={values.scrollSeconds <= LEINWAND_MIN_SECONDS}
              onClick={() => save({ ...values, scrollSeconds: Math.max(LEINWAND_MIN_SECONDS, values.scrollSeconds - 1) })}
              data-testid="leinwand-faster"
            >
              schneller
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={label}>Schrittweite</span>
            <button type="button" disabled={values.scrollStepRows <= 1} onClick={() => save({ ...values, scrollStepRows: values.scrollStepRows - 1 })}>
              −
            </button>
            <strong data-testid="leinwand-step" style={{ minWidth: '4.6rem', textAlign: 'center' }}>
              {values.scrollStepRows} {values.scrollStepRows === 1 ? 'Zeile' : 'Zeilen'}
            </strong>
            <button type="button" disabled={values.scrollStepRows >= 13} onClick={() => save({ ...values, scrollStepRows: values.scrollStepRows + 1 })}>
              +
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={label}>Rangliste</span>
            <button type="button" onClick={() => save({ ...values, paused: !values.paused })} data-testid="leinwand-pause">
              {values.paused ? 'Weiter' : 'Pause'}
            </button>
            {values.paused && <span style={{ color: '#f4c52d', fontSize: '0.8rem', fontWeight: 700 }}>angehalten</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={label}>Ausgabe</span>
            {(['TV', 'Beamer'] as const).map((o) => (
              <button key={o} type="button" className={values.output === o ? 'primary' : undefined} onClick={() => save({ ...values, output: o })} data-testid={`leinwand-output-${o}`}>
                {o}
              </button>
            ))}
          </div>
          {error && <p style={{ color: DANGER, margin: 0, fontSize: '0.8rem' }}>{error}</p>}
        </div>
      )}
    </div>
  )
}

function EndQualificationButton({ eventId, tournamentId, status, onDone }: { eventId: string; tournamentId: string; status: string; onDone: () => void }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'FinalStarted' || status === 'Finished') {
    return <span style={{ fontSize: '0.85rem', color: TEXT_MUTED }}>Vorrunde beendet – K.O.-Runde läuft</span>
  }

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.setTournamentStatus(eventId, tournamentId, 'FinalStarted')
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  if (!asking) {
    return (
      <button type="button" className="primary" onClick={() => setAsking(true)} data-testid="end-qualification" style={{ fontSize: '1rem', padding: '0.7rem 1.2rem' }}>
        Vorrunde beenden → K.O.-Runde
      </button>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
      <span style={{ fontSize: '0.85rem' }}>Vorrunde wirklich beenden? Finalplätze sind danach gesperrt.</span>
      <button type="button" onClick={() => setAsking(false)} disabled={busy}>
        Abbrechen
      </button>
      <button type="button" className="primary" onClick={confirm} disabled={busy} data-testid="end-qualification-confirm">
        {busy ? 'Wird beendet …' : 'Ja, Vorrunde beenden'}
      </button>
      {error && <span style={{ color: DANGER, fontSize: '0.8rem' }}>{error}</span>}
    </div>
  )
}
