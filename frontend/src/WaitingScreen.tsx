import { useEffect, useState } from 'react'
import type { CurrentEventState } from './currentEvent'
import logo from './assets/logo-full-transparent.svg'

/**
 * Wartebildschirm für Tablet, Board-Monitor und Leinwand (P1-11, E-53):
 * – Laptop erreichbar, kein Event aktiv: „Gleich geht's los … warte auf das Event“
 * – Laptop nicht erreichbar: „Gleich fliegen die Pfeile … warte nur noch auf die Turnierleitung“
 * Hochkant und quer gleichermaßen (Größen relativ zum Bildschirm).
 */
export function WaitingScreen({ state, device }: { state: CurrentEventState; device: string }) {
  const loading = state.eventId === undefined && !state.offline
  const offline = state.offline
  const head = offline ? 'Gleich fliegen die Pfeile …' : "Gleich geht's los …"
  const sub = offline ? 'warte nur noch auf die Turnierleitung' : 'warte auf das Event'

  return (
    <main
      data-testid="waiting-screen"
      data-state={loading ? 'loading' : offline ? 'offline' : 'no-event'}
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4vmin',
        padding: '6vmin',
        boxSizing: 'border-box',
        background: 'radial-gradient(ellipse at 50% 40%, #1b2128 0%, #050608 70%)',
        color: '#f3f5f7',
        fontFamily: 'var(--lpd-font)',
        textAlign: 'center',
        overflow: 'hidden',
      }}
    >
      <img src={logo} alt="Let's Play Darts" style={{ width: '46vmin', maxWidth: 520, height: 'auto' }} />
      {!loading && (
        <>
          <div className="lpd-chrome-text" style={{ fontSize: '9vmin', fontWeight: 900, fontStyle: 'italic', lineHeight: 1.05 }}>
            {head}
          </div>
          <div style={{ fontSize: '5vmin', fontWeight: 700, color: '#f4c52d', lineHeight: 1.15 }}>
            {sub}
            <WaitingDots />
          </div>
        </>
      )}
      {/* LPD-Streifen und Geräte-Hinweis für den Aufbau. */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <div style={{ fontSize: '2.2vmin', color: '#8f99a3', padding: '0 0 2vmin' }}>
          {device} · {window.location.host}
        </div>
        <div style={{ display: 'flex', height: '1.2vmin' }}>
          <div style={{ flex: 1, background: '#0b5a1e' }} />
          <div style={{ flex: 1, background: '#f4ad00' }} />
          <div style={{ flex: 1, background: '#d0103a' }} />
        </div>
      </div>
    </main>
  )
}

/** Drei Punkte, die nacheinander erscheinen – zeigt, dass das Gerät lebt. */
function WaitingDots() {
  const [n, setN] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x + 1) % 4), 600)
    return () => clearInterval(t)
  }, [])
  return <span style={{ display: 'inline-block', width: '1.4em', textAlign: 'left' }}>{'.'.repeat(n)}</span>
}
