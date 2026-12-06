import { useContext, useState } from 'react'
import { LogoBadge, LogoStyleContext } from './LogoBadge'
import type { KoGame, KoState } from './api'

/**
 * Siegersheet als 5. Leinwand-Ansicht (Paket 6, P6-01 bis P6-03, P6-05).
 * Das Video (ohne Text, gerendert mit `docs/assets/Siegersheet-render_v3-ohne-Text.py`)
 * bringt Bühne, Podeste, Spots, Pokal, Funken und Goldregen. Darüber blendet
 * die Software zeitgleich ein: Kundenlogo, LPD-Logo, Eventname 2-zeilig Chrom,
 * „DIE SIEGER“ gold und die Namen auf den Podesten (Zeiten und Maße wie im
 * Render-Skript v3). Danach bleibt das Standbild stehen, der Glanz läuft
 * immer wieder über die Namen.
 */
export const CEREMONY_VIDEO = '/media/LPD-Siegersheet-Leinwand-ohne-Text-v3.mp4'

// Geometrie aus Siegersheet-render_v3.py (quer, 1920 × 1080)
const BW = 380
const GAP = 14
const LEFT = (1920 - (BW * 3 + GAP * 2)) / 2
const BASE_Y = 1015
const HEIGHT = { 1: 300, 2: 210, 3: 150 } as const
const X = { 2: LEFT, 1: LEFT + BW + GAP, 3: LEFT + 2 * (BW + GAP) } as const
/** Podest wächst ab … s; der Name steigt 0,85 s später ein (0,6 s). */
const START = { 3: 1.0, 2: 2.5, 1: 4.0 } as const

const GRADIENT = {
  1: 'linear-gradient(180deg, #fff6c8 0%, #f7d662 35%, #b08016 62%, #e8ba3c 82%, #f7d662 100%)',
  2: 'linear-gradient(180deg, #ebeef2 0%, #c4c9cf 35%, #787e86 62%, #b2b8be 82%, #c4c9cf 100%)',
  3: 'linear-gradient(180deg, #ffdebe 0%, #d6965f 35%, #7a4822 62%, #be7c48 82%, #d6965f 100%)',
} as const

export interface Podium {
  first: string | null
  second: string | null
  /** Ein Name mit Spiel um Platz 3, sonst beide Verlierer der Semi-Finals (P6-03). */
  third: string[]
}

function names(game: KoGame | undefined, ids: string[]): string[] {
  if (!game) return []
  return ids.map((id) => game.slots.find((s) => s.playerId === id)?.name).filter((n): n is string => !!n)
}

/** Plätze 1–3 aus dem K.O.-Baum. */
export function podiumOf(ko: KoState | null): Podium {
  const rounds = ko?.rounds ?? []
  const last = rounds[rounds.length - 1]
  const final = last?.games.find((g) => !g.isThirdPlace)
  const thirdGame = last?.games.find((g) => g.isThirdPlace)
  const result = final?.decided ? final.result : []
  const [first, second] = [names(final, result.slice(0, 1))[0] ?? null, names(final, result.slice(1, 2))[0] ?? null]
  let third: string[] = []
  if (thirdGame) third = thirdGame.decided ? names(thirdGame, thirdGame.result.slice(0, 1)) : []
  else if (result.length >= 3) third = names(final, result.slice(2, 3))
  else if (rounds.length >= 2) {
    // Ohne Spiel um Platz 3: beide Verlierer der Semi-Finals (zwei Dritte).
    const semis = rounds[rounds.length - 2].games.filter((g) => g.decided && g.slots.length === 2)
    third = semis.flatMap((g) => names(g, g.result.slice(1, 2)))
  }
  return { first, second, third }
}

/** Eventname auf zwei Zeilen (wie „SOMMERFEST / DARTS NIGHT 2026“). */
function twoLines(name: string): [string, string] {
  const words = name.toUpperCase().split(/\s+/).filter(Boolean)
  if (words.length < 2) return [words[0] ?? '', '']
  let best = 1
  let bestDiff = Infinity
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (diff < bestDiff) {
      bestDiff = diff
      best = i
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

export function CeremonyView({
  ko,
  eventName,
  lpdLogo,
  customerLogo,
}: {
  ko: KoState | null
  eventName: string
  lpdLogo: string
  customerLogo: string | null
}) {
  // Die Einblendungen laufen in der Zeit des Videos: beim Start wird die
  // schon gelaufene Videozeit abgezogen (bei fehlendem Video sofort ab 0).
  const [offset, setOffset] = useState<number | null>(null)
  const logoStyle = useContext(LogoStyleContext)
  const running = offset !== null
  const at = (seconds: number) => `${(seconds - (offset ?? 0)).toFixed(2)}s`
  const podium = podiumOf(ko)
  const [line1, line2] = twoLines(eventName)

  return (
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 80%, #2e2209 0%, #0b0a08 50%, #030405 100%)', overflow: 'hidden' }} data-testid="leinwand-ceremony">
      <video
        src={CEREMONY_VIDEO}
        autoPlay
        muted
        playsInline
        preload="auto"
        onPlaying={(e) => setOffset((o) => o ?? e.currentTarget.currentTime)}
        onError={() => setOffset((o) => o ?? 0)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      {running && (
        <div className="cer-layer">
          {/* Kopf: Kundenlogo auf weißer Fläche, mittig (Thomas 06.12.2026). */}
          {customerLogo && (
            <div className="cer-in" style={{ position: 'absolute', top: 40, left: 0, right: 0, height: 130, display: 'flex', justifyContent: 'center', animationDelay: at(0.2) }}>
              <LogoBadge src={customerLogo} style={logoStyle} height={130} maxWidth={620} />
            </div>
          )}
          {/* LPD-Logo klein unten rechts außen. */}
          <img className="cer-in" src={lpdLogo} alt="Let's Play Darts" style={{ position: 'absolute', right: 44, bottom: 34, height: 86, animationDelay: at(0.2) }} />
          <div className="cer-in" style={{ position: 'absolute', top: 175, left: 0, right: 0, textAlign: 'center', animationDelay: at(0.2) }}>
            <div className="cer-chrome" style={{ fontSize: 104, lineHeight: 0.9 }}>{line1}</div>
            {line2 && <div className="cer-chrome" style={{ fontSize: 104, lineHeight: 0.9 }}>{line2}</div>}
          </div>
          <div className="cer-in" style={{ position: 'absolute', top: 380, left: 0, right: 0, textAlign: 'center', color: '#f4c52d', fontSize: 34, fontWeight: 700, letterSpacing: '0.5em', animationDelay: at(0.2) }}>
            DIE SIEGER
          </div>

          <PodiumName place={2} lines={podium.second ? [podium.second] : []} at={at} />
          <PodiumName place={1} lines={podium.first ? [podium.first] : []} at={at} />
          <PodiumName place={3} lines={podium.third} at={at} />
        </div>
      )}
    </div>
  )
}

function PodiumName({ place, lines, at }: { place: 1 | 2 | 3; lines: string[]; at: (seconds: number) => string }) {
  if (lines.length === 0) return null
  const two = lines.length > 1
  const size = place === 1 ? 72 : two ? 46 : 56
  const longest = Math.max(...lines.map((l) => l.length))
  // Breite begrenzen: lange Namen etwas kleiner (Barlow Condensed ≈ 0,45 em je Zeichen).
  const fontSize = Math.min(size, Math.floor((BW + 40) / Math.max(1, longest * 0.47)))
  const centerY = BASE_Y - HEIGHT[place] - (place === 1 ? 56 : two ? 78 : 48)
  return (
    <div
      className="cer-name"
      data-testid={`ceremony-place-${place}`}
      style={{
        position: 'absolute',
        left: X[place] - 40,
        width: BW + 80,
        top: centerY,
        transform: 'translateY(-50%)',
        textAlign: 'center',
        animationDelay: at(START[place] + 0.85),
      }}
    >
      {lines.map((line) => (
        <div
          key={line}
          className="cer-shine"
          style={{
            fontSize,
            lineHeight: 1,
            backgroundImage: `linear-gradient(105deg, transparent 42%, rgba(255,255,255,.95) 50%, transparent 58%), ${GRADIENT[place]}`,
            animationDelay: at(START[place] + 1.5),
            filter: place === 1 ? 'drop-shadow(0 0 18px rgba(255,204,77,.55))' : 'drop-shadow(0 0 10px rgba(150,150,150,.35))',
          }}
        >
          {line.toUpperCase()}
        </div>
      ))}
    </div>
  )
}
