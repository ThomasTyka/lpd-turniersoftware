import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { LogoBadge } from '../LogoBadge'
import { parseLogoStyle } from '../logoAnalysis'
import { api, type EventBranding } from '../api'
import lpdLogo from '../assets/logo-full-transparent.svg'
import { rejectionText, type PendingTurn } from '../pendingTurns'
import type { ConnectionState } from '../realtime'
import './tablet.css'

/** Gestaltet wird auf 800 × 1280 (Lenovo Tab M10 hochkant); hier wird auf den echten Bildschirm skaliert. */
export const STAGE_W = 800
export const STAGE_H = 1280

export function TabletFrame({ children }: { children: ReactNode }) {
  const [box, setBox] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useLayoutEffect(() => {
    const measure = () => setBox({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', measure)
    }
  }, [])
  const scale = Math.min(box.w / STAGE_W, box.h / STAGE_H)
  const left = Math.max(0, (box.w - STAGE_W * scale) / 2)
  return (
    <div className="t-viewport">
      <div className="t-stage" data-testid="tablet-stage" style={{ transform: `scale(${scale})`, left }}>
        {children}
      </div>
    </div>
  )
}

/** Kundenlogo immer auf heller Fläche (D-04); ohne Logo bleibt der Platz leer. */
export function CustomerLogo({ eventId, branding }: { eventId: string; branding: EventBranding | null }) {
  if (!branding?.hasLogo) return <div className="t-kl-empty" />
  // E-50: aufbereitetes Logo in passender Darstellung.
  return (
    <div style={{ height: 44, display: 'flex', alignItems: 'center', minWidth: 0 }}>
      <LogoBadge src={api.logoUrl(eventId, branding.logoVersion)} style={parseLogoStyle(branding.logoStyle)} height={44} maxWidth="100%" />
    </div>
  )
}

export function LpdLogo() {
  return <img src={lpdLogo} alt="LPD" />
}

/** Kopfzeile für Auswahl, Korrektur und Siegerehrung: Kundenlogo · Eventname · LPD-Logo (P2-02). */
export function TopBar({ eventId, branding }: { eventId: string; branding: EventBranding | null }) {
  return (
    <div className="t-topbar">
      <CustomerLogo eventId={eventId} branding={branding} />
      <div className="t-eventname">{branding?.name ?? ''}</div>
      <div className="t-lpd">
        <LpdLogo />
      </div>
    </div>
  )
}

/**
 * Eingabe über das Ziffernfeld 4 × 3 (P2-03): 7 8 9 ⌫ / 4 5 6 C / 1 2 3 0.
 * Höchstens drei Stellen und höchstens `max` – eine Taste, die darüber
 * hinausginge, wird einfach ignoriert.
 */
export function useNumpad(max = 180) {
  const [value, setValue] = useState('')
  const press = (key: string) => {
    if (key === 'C') return setValue('')
    if (key === '⌫') return setValue((v) => v.slice(0, -1))
    setValue((v) => {
      const next = v === '0' ? key : v + key
      if (next.length > 3 || Number(next) > max) return v
      return next
    })
  }
  return { value, setValue, press }
}

const KEYS = ['7', '8', '9', '⌫', '4', '5', '6', 'C', '1', '2', '3', '0']

export function Numpad({ onPress, height, fontSize }: { onPress: (key: string) => void; height: number; fontSize?: number }) {
  return (
    <div className="t-keys" style={{ height }}>
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          className={`t-key${key === '⌫' || key === 'C' ? ' red' : ''}`}
          style={fontSize ? { fontSize } : undefined}
          aria-label={key === '⌫' ? 'Löschen' : key === 'C' ? 'Eingabe leeren' : key}
          // pointerdown statt click: reagiert sofort, auch bei schnellem Tippen (P2-05)
          onPointerDown={(e) => {
            e.preventDefault()
            onPress(key)
          }}
        >
          {key === '⌫' ? <BackspaceIcon /> : key}
        </button>
      ))}
    </div>
  )
}

function BackspaceIcon() {
  return (
    <svg width="58" height="40" viewBox="0 0 29 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M8 1h18a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8L1 10z" />
      <path d="M13 6l8 8M21 6l-8 8" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  )
}

/** Verbindung und Offline-Warteschlange (E-17, E-18), klein oben rechts. */
export function StatusBadge({
  connectionState,
  offline,
  queue,
}: {
  connectionState: ConnectionState
  offline: boolean
  queue: PendingTurn[]
}) {
  const rejected = queue[0]?.rejection
  const color = connectionState === 'connected' && !offline ? '#3ddc84' : connectionState === 'connecting' ? '#e8b800' : '#e05252'
  return (
    <div className="t-status">
      {queue.length > 0 && (
        <span data-testid="pending-turns" style={{ color: rejected ? '#ff8a8a' : '#c9cfd5', background: 'rgba(5,6,8,.85)', padding: '2px 8px', borderRadius: 6 }}>
          {rejected
            ? `Gestoppt – ${queue.length} ${queue.length === 1 ? 'Wurf wartet' : 'Würfe warten'}`
            : !offline
              ? `${queue.length} ${queue.length === 1 ? 'Wurf wird' : 'Würfe werden'} gesendet…`
              : `Offline – ${queue.length} ${queue.length === 1 ? 'Wurf wartet' : 'Würfe warten'}`}
        </span>
      )}
      <span className="t-dot" title={`Verbindung: ${connectionState}`} style={{ background: color }} />
    </div>
  )
}

/**
 * Ein Wurf, den der Server abgelehnt hat (E-17): bleibt stehen, bis am
 * Tablet entschieden wird – erneut senden oder verwerfen (zweimal tippen).
 */
export function RejectedTurnBanner({ turn, onRetry, onDiscard }: { turn: PendingTurn; onRetry: () => void; onDiscard: () => void }) {
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  useEffect(() => {
    if (!confirmDiscard) return
    const t = setTimeout(() => setConfirmDiscard(false), 3000)
    return () => clearTimeout(t)
  }, [confirmDiscard])

  return (
    <div
      role="alert"
      data-testid="rejected-turn"
      style={{
        position: 'absolute',
        left: 24,
        right: 24,
        top: 70,
        zIndex: 15,
        borderRadius: 14,
        border: '3px solid #d0103a',
        background: '#1a0d10',
        padding: '18px 22px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        boxShadow: '0 10px 40px rgba(0,0,0,.6)',
      }}
    >
      <p style={{ margin: 0, fontSize: 32, fontWeight: 900, color: '#ff8a8a' }}>
        Wurf von {turn.playerName || 'Spieler'} ({turn.score}) nicht übernommen
      </p>
      <p style={{ margin: 0, fontSize: 22, fontFamily: 'var(--lpd-font-text)', color: '#d7dce1' }}>{rejectionText(turn.rejection!)}</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <button type="button" className="t-btn t-btn-gold" style={{ height: 76, fontSize: 30 }} onClick={onRetry}>
          Erneut senden
        </button>
        <button
          type="button"
          className="t-btn t-btn-red"
          style={{ height: 76, fontSize: confirmDiscard ? 24 : 30, background: confirmDiscard ? '#d0103a' : undefined, color: confirmDiscard ? '#fff' : undefined }}
          onClick={() => {
            if (confirmDiscard) {
              setConfirmDiscard(false)
              onDiscard()
            } else {
              setConfirmDiscard(true)
            }
          }}
        >
          {confirmDiscard ? 'Wirklich verwerfen? Erneut drücken' : 'Verwerfen'}
        </button>
      </div>
    </div>
  )
}
