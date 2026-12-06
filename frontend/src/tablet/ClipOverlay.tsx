import { useEffect, useRef, useState } from 'react'
import { api, type EventBranding, type Game } from '../api'
import lpdHell from '../assets/lpd-hell.png'
import { LogoBadge } from '../LogoBadge'
import { parseLogoStyle } from '../logoAnalysis'

/**
 * Highscore-Clips am Tablet (P2-17, P2-20, P2-21): Wurf 100–179 → Highscore-
 * Clip, 180 → eigener Clip. Läuft im oberen Bereich über der Spielanzeige,
 * das Ziffernfeld bleibt bedienbar. Korrekturen lösen nichts aus (gleiche
 * Zahl an Aufnahmen). Ein laufender Clip wird nie abgebrochen, weitere warten.
 * Ende über „ended“ + Sicherung nach 4 s, bei Fehler ohne Clip weiter.
 * Die Software blendet ein: drei LPD-Flights (nur 100+, der 180-Clip bringt
 * sie selbst mit), Punkte bzw. „MAXIMUM!“ (erst nach dem Einschlag), Name,
 * Eventname klein in Chrom und Kundenlogo klein.
 */
export const CLIP_100 = '/media/LPD-Clip-100plus-v8-nur-Effekte-1080x1920.mp4'
export const CLIP_180 = '/media/LPD-Clip-180-v2-nur-Effekte-1080x1920.mp4'
/** Laufende Clips melden sich, damit Rekorde in der Laufzeile warten (P2-22: erst Clip, dann Rekord). */
export const CLIP_STATE_EVENT = 'lpd-clip-state'
export function clipActive(): boolean {
  return (window as unknown as { __lpdClipActive?: boolean }).__lpdClipActive === true
}
function setClipActive(active: boolean) {
  ;(window as unknown as { __lpdClipActive?: boolean }).__lpdClipActive = active
  window.dispatchEvent(new Event(CLIP_STATE_EVENT))
}

const SAFETY_MS = 4000
/** Einschlag der „180“ im Clip (P2-21, am Clip geprüft). */
const IMPACT_180_S = 1.2
/** Punkte/Name beim 100+-Clip, sobald „HIGHSCORE“ steht. */
const SHOW_100_S = 0.45

interface Clip {
  key: string
  playerName: string
  score: number
}

/** Neue Würfe ab 100 aus dem angezeigten Spielstand erkennen (nicht bei Korrekturen). */
function useHighThrows(game: Game | null | undefined, onThrow: (clip: Clip) => void) {
  const prev = useRef<Game | null | undefined>(game)
  useEffect(() => {
    const before = prev.current
    prev.current = game
    if (!game || !before || before.id !== game.id) return
    for (const e of game.entries) {
      const old = before.entries.find((x) => x.playerId === e.playerId)
      if (!old || e.roundScores.length <= old.roundScores.length) continue
      const score = e.roundScores[e.roundScores.length - 1]
      if (score >= 100) onThrow({ key: `${game.id}-${e.playerId}-${e.roundScores.length}`, playerName: e.playerName, score })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])
}

function twoLines(name: string): string[] {
  const words = name.toUpperCase().split(/\s+/).filter(Boolean)
  if (words.length < 2) return [name.toUpperCase()]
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

export function ClipOverlay({ game, eventId, branding, height }: { game: Game | null | undefined; eventId: string; branding: EventBranding | null; height: number }) {
  const [queue, setQueue] = useState<Clip[]>([])
  const [leaving, setLeaving] = useState(false)
  const current = queue[0] ?? null

  useHighThrows(game, (clip) => setQueue((q) => (q.some((c) => c.key === clip.key) ? q : [...q, clip])))

  useEffect(() => {
    setClipActive(current !== null)
  }, [current])
  useEffect(() => () => setClipActive(false), [])

  const finish = () => {
    if (leaving) return
    setLeaving(true)
    // Weiche Überblendung zurück (~0,3 s).
    setTimeout(() => {
      setLeaving(false)
      setQueue((q) => q.slice(1))
    }, 300)
  }

  return (
    <>
      {/* Beim Start vorladen (P2-20), damit der erste Clip sofort läuft. */}
      <div style={{ display: 'none' }}>
        <video src={CLIP_100} preload="auto" muted />
        <video src={CLIP_180} preload="auto" muted />
      </div>
      {current && <ClipPlayer key={current.key} clip={current} eventId={eventId} branding={branding} height={height} leaving={leaving} onDone={finish} />}
    </>
  )
}

function ClipPlayer({
  clip,
  eventId,
  branding,
  height,
  leaving,
  onDone,
}: {
  clip: Clip
  eventId: string
  branding: EventBranding | null
  height: number
  leaving: boolean
  onDone: () => void
}) {
  const is180 = clip.score === 180
  const [t, setT] = useState(0)
  const done = useRef(false)
  const end = () => {
    if (done.current) return
    done.current = true
    onDone()
  }

  useEffect(() => {
    const safety = setTimeout(end, SAFETY_MS)
    return () => clearTimeout(safety)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showMain = t >= (is180 ? IMPACT_180_S : SHOW_100_S)
  const lines = twoLines(branding?.name ?? '')

  return (
    <div
      data-testid="clip-overlay"
      data-clip={is180 ? '180' : '100'}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height,
        zIndex: 30,
        overflow: 'hidden',
        background: '#000',
        opacity: leaving ? 0 : 1,
        transition: 'opacity .3s',
        fontFamily: 'var(--lpd-font)',
        pointerEvents: 'none',
      }}
    >
      <video
        src={is180 ? CLIP_180 : CLIP_100}
        autoPlay
        muted
        playsInline
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onEnded={end}
        onError={end}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }}
      />
      {/* Drei LPD-Flights oben (nur 100+, von Anfang an). */}
      {!is180 && (
        <div style={{ position: 'absolute', top: 34, left: '50%', transform: 'translateX(-50%)', width: 255 * 0.72, height: 82 * 0.72, overflow: 'hidden' }}>
          <img src={lpdHell} alt="" style={{ width: 600 * 0.72, marginLeft: -172 * 0.72, marginTop: -6 * 0.72, display: 'block' }} />
        </div>
      )}
      {showMain && (
        <div className="t-clip-in" style={{ position: 'absolute', left: 0, right: 0, top: is180 ? 430 : 400, textAlign: 'center' }}>
          <div
            data-testid="clip-score"
            style={{
              fontSize: is180 ? 120 : 190,
              fontWeight: 900,
              fontStyle: 'italic',
              lineHeight: 1,
              color: 'transparent',
              background: 'linear-gradient(180deg,#fff3b0 0%,#f4c52d 45%,#a97c0c 60%,#f7d55a 75%,#c79513 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              filter: 'drop-shadow(0 4px 18px rgba(0,0,0,.8))',
            }}
          >
            {is180 ? 'MAXIMUM!' : clip.score}
          </div>
          <div style={{ fontSize: 64, fontWeight: 800, color: '#fff', marginTop: 10, textShadow: '0 3px 14px rgba(0,0,0,.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 24px' }}>
            {clip.playerName}
          </div>
        </div>
      )}
      {/* Eventname klein in Chrom, Kundenlogo klein (Gewichtung: Punkte > Name > Eventname > Logo). */}
      <div style={{ position: 'absolute', left: 24, right: 24, bottom: 18, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div className="lpd-chrome-text" style={{ fontSize: 30, fontWeight: 900, fontStyle: 'italic', lineHeight: 1 }}>
          {lines.map((l) => (
            <div key={l}>{l}</div>
          ))}
        </div>
        {branding?.hasLogo && <LogoBadge src={api.logoUrl(eventId, branding.logoVersion)} style={parseLogoStyle(branding.logoStyle)} height={52} maxWidth={180} />}
      </div>
    </div>
  )
}
