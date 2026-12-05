import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getToken } from './api'
import logo from './assets/logo-full-transparent.svg'

/** P3-13 (Thomas 05.12.2026): nach 3 Minuten ohne Bedienung von selbst sperren. */
export const IDLE_LOCK_MS = 3 * 60 * 1000
/** Entsperr-PIN (E-41/P3-13). Schutz gegen Kunden am Laptop, kein Passwortschutz. */
const UNLOCK_PIN = '4719'
const LOCKED_KEY = 'lpd_screen_locked'
/** Tastenkürzel zum sofortigen Sperren: Strg + Alt + L. */
const isLockShortcut = (e: KeyboardEvent) => e.ctrlKey && e.altKey && e.key.toLowerCase() === 'l'

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

/**
 * Bildschirmschoner der Turnierleitung (P3-13): sperrt nach 3 Minuten ohne
 * Bedienung oder sofort per Knopf „Sperren“ / Strg+Alt+L. Entsperren nur mit
 * PIN 4719. Die Sperre übersteht ein Neuladen der Seite. Die Anmeldung
 * bleibt zusätzlich (E-41). Nur aktiv, solange jemand angemeldet ist.
 */
export function ScreenLock() {
  const [locked, setLocked] = useState(() => localStorage.getItem(LOCKED_KEY) === '1')
  const [loggedIn, setLoggedIn] = useState(() => getToken() !== null)
  const lastActivity = useRef(Date.now())

  const lock = () => {
    localStorage.setItem(LOCKED_KEY, '1')
    setLocked(true)
  }

  // Anmeldung kann sich ändern (Anmelden/Abmelden) – regelmäßig nachsehen.
  useEffect(() => {
    const interval = setInterval(() => setLoggedIn(getToken() !== null), 2000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!loggedIn || locked) return
    const touch = () => {
      lastActivity.current = Date.now()
    }
    const onKey = (e: KeyboardEvent) => {
      if (isLockShortcut(e)) {
        e.preventDefault()
        lock()
      }
    }
    lastActivity.current = Date.now()
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, touch, { passive: true }))
    window.addEventListener('keydown', onKey)
    const interval = setInterval(() => {
      if (Date.now() - lastActivity.current >= IDLE_LOCK_MS) lock()
    }, 5000)
    return () => {
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, touch))
      window.removeEventListener('keydown', onKey)
      clearInterval(interval)
    }
  }, [loggedIn, locked])

  if (!loggedIn) return null

  return createPortal(
    locked ? (
      <LockScreen
        onUnlock={() => {
          localStorage.removeItem(LOCKED_KEY)
          lastActivity.current = Date.now()
          setLocked(false)
        }}
      />
    ) : (
      <button
        type="button"
        onClick={lock}
        data-testid="screen-lock-button"
        title="Turnierleitung sperren (Strg + Alt + L)"
        style={{
          position: 'fixed',
          bottom: '0.9rem',
          right: '0.9rem',
          zIndex: 9000,
          padding: '0.35rem 0.75rem',
          fontSize: '0.78rem',
          borderRadius: '999px',
          border: '1px solid #f4c52d',
          background: 'rgba(5,6,8,0.85)',
          color: '#f4c52d',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        🔒 Sperren
      </button>
    ),
    document.body,
  )
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pin === UNLOCK_PIN) {
      onUnlock()
    } else {
      setWrong(true)
      setPin('')
    }
  }

  return (
    <div
      data-testid="screen-lock"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'radial-gradient(circle at 50% 35%, #12161b, #050608 70%)',
        color: '#f3f5f7',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1.6rem',
        fontFamily: 'var(--lpd-font)',
      }}
    >
      <img src={logo} alt="Let's Play Darts" style={{ height: '6rem' }} />
      <div style={{ fontSize: '4.5rem', fontWeight: 900, letterSpacing: '0.04em', fontVariantNumeric: 'tabular-nums' }}>
        {now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
      </div>
      <div style={{ fontSize: '1.1rem', color: '#c9cfd5' }}>Turnierleitung gesperrt</div>
      <form onSubmit={submit} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value)
            setWrong(false)
          }}
          placeholder="PIN"
          data-testid="screen-lock-pin"
          style={{ width: '8rem', fontSize: '1.4rem', textAlign: 'center', letterSpacing: '0.3em', padding: '0.5rem' }}
        />
        <button type="submit" className="primary" style={{ fontSize: '1.1rem', padding: '0.6rem 1.2rem' }} data-testid="screen-lock-unlock">
          Entsperren
        </button>
      </form>
      {wrong && <div style={{ color: '#ff8a8a', fontWeight: 700 }}>Falsche PIN</div>}
    </div>
  )
}
