import { createContext } from 'react'
import { effectiveMode, type LogoStyle } from './logoAnalysis'

/** Darstellung des Kundenlogos für alle Ansichten darunter (Leinwand). */
export const LogoStyleContext = createContext<LogoStyle | null>(null)

/**
 * Kundenlogo auf dunklem Grund (E-50): je nach Logo auf einer passend
 * zugeschnittenen hellen Fläche, direkt auf Schwarz oder mit eigenem
 * Hintergrund – immer so groß wie möglich in der vorgegebenen Höhe/Breite.
 * Ohne aufbereitete Fassung (alte Logos) wie bisher auf heller Fläche (D-04).
 */
export function LogoBadge({
  src,
  style,
  height,
  maxWidth,
  testId,
  onLight = false,
}: {
  src: string
  style: LogoStyle | null
  height: number
  maxWidth: number | string
  testId?: string
  /** Heller Untergrund (Beamer): ein helles Logo bekommt dann eine dunkle Fläche. */
  onLight?: boolean
}) {
  const mode = effectiveMode(style)
  const darkPlate = mode === 'direct' && onLight
  const radius = Math.round(height * 0.12)
  if (mode === 'direct' && !darkPlate) {
    return <img src={src} alt="Kundenlogo" data-testid={testId} data-logo-mode={mode} style={{ height, maxWidth, objectFit: 'contain', display: 'block' }} />
  }
  if (mode === 'own') {
    return (
      <img
        src={src}
        alt="Kundenlogo"
        data-testid={testId}
        data-logo-mode={mode}
        style={{ height, maxWidth, objectFit: 'contain', display: 'block', borderRadius: radius, boxShadow: '0 2px 14px rgba(0,0,0,.35)' }}
      />
    )
  }
  // Helle Fläche, eng um das Logo geschnitten, gleichmäßiger Innenabstand.
  const pad = Math.round(height * (style ? style.padding : 0.1))
  return (
    <div
      data-testid={testId}
      data-logo-mode={mode}
      style={{
        height,
        maxWidth,
        boxSizing: 'border-box',
        padding: `${pad}px ${Math.round(pad * 1.4)}px`,
        borderRadius: radius,
        background: darkPlate ? 'linear-gradient(180deg, #1b2128 0%, #0b0e12 100%)' : 'linear-gradient(180deg, #ffffff 0%, #f1f3f5 100%)',
        boxShadow: '0 2px 14px rgba(0,0,0,.35)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <img src={src} alt="Kundenlogo" style={{ height: '100%', maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
    </div>
  )
}
