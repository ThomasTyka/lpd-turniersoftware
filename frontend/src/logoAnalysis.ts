/**
 * Logo-Aufbereitung (E-50, Thomas 06.12.2026): Beim Hochladen wertet die
 * Turnierleitung das Kundenlogo im Browser aus – ohne Zusatzprogramme, offline.
 *
 * 1. Hintergrund erkennen (transparent, weiß/hell, farbig) und den Rand
 *    wegschneiden, damit das Logo seinen Platz ausfüllt.
 * 2. Heller Hintergrund wird durchsichtig (Farbe → Transparenz), damit die
 *    Software die helle Fläche selbst sauber zeichnen kann.
 * 3. Darstellung vorschlagen: dunkle Schrift/Symbole → helle Fläche,
 *    helles Logo → direkt auf Schwarz, eigener farbiger Hintergrund → so lassen.
 * 4. Logofarben bestimmen (für das Welcome, P4-30).
 */

export type LogoMode = 'plate' | 'direct' | 'own'

export interface LogoStyle {
  version: 1
  /** Gewählte Darstellung; „auto“ = erkannte nehmen. */
  mode: 'auto' | LogoMode
  detected: LogoMode
  /** Innenabstand der hellen Fläche, Anteil der Höhe (0–0,3). */
  padding: number
  /** Logofarben, häufigste zuerst (ohne Weiß/Schwarz/Grau). */
  colors: string[]
  /** Kräftigste Logofarbe – Akzent fürs Welcome. */
  accent: string | null
  /** Eigener Hintergrund des Logos (nur bei „own“). */
  background: string | null
}

export const DEFAULT_PADDING = 0.14

export function parseLogoStyle(json: string | null | undefined): LogoStyle | null {
  if (!json) return null
  try {
    const s = JSON.parse(json) as LogoStyle
    return s && s.version === 1 ? s : null
  } catch {
    return null
  }
}

export function effectiveMode(style: LogoStyle | null): LogoMode {
  if (!style) return 'plate'
  return style.mode === 'auto' ? style.detected : style.mode
}

const MAX_SIDE = 1600

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Logo konnte nicht gelesen werden.'))
    img.src = src
  })
}

const lum = (r: number, g: number, b: number) => {
  const c = (v: number) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)
}

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

function hsl(r: number, g: number, b: number) {
  const R = r / 255
  const G = g / 255
  const B = b / 255
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min)
  return { s, l }
}

export interface LogoAnalysis {
  blob: Blob
  previewUrl: string
  style: LogoStyle
}

/** Wertet ein Logo aus (Datei oder URL) und liefert die aufbereitete Fassung als PNG. */
export async function analyzeLogo(source: Blob | string, previous?: LogoStyle | null): Promise<LogoAnalysis> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  const img = await loadImage(url)
  if (typeof source !== 'string') URL.revokeObjectURL(url)

  // SVG ohne eigene Größe: auf 1200 px Breite zeichnen.
  let w = img.naturalWidth || 1200
  let h = img.naturalHeight || 600
  const scale = Math.min(MAX_SIDE / Math.max(w, h), img.naturalWidth ? 1 : 4)
  w = Math.max(1, Math.round(w * scale))
  h = Math.max(1, Math.round(h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h)
  const px = data.data

  // ---- 1. Hintergrund am Rand erkennen ----
  const border: number[] = []
  const pushPx = (x: number, y: number) => border.push((y * w + x) * 4)
  for (let x = 0; x < w; x++) {
    pushPx(x, 0)
    pushPx(x, h - 1)
  }
  for (let y = 0; y < h; y++) {
    pushPx(0, y)
    pushPx(w - 1, y)
  }
  const transparentShare = border.filter((i) => px[i + 3] < 16).length / border.length
  let bg: [number, number, number] | null = null
  let bgKind: 'transparent' | 'light' | 'color' | 'none' = 'none'
  if (transparentShare > 0.6) bgKind = 'transparent'
  else {
    const opaque = border.filter((i) => px[i + 3] >= 16)
    const median = (k: number) => {
      const v = opaque.map((i) => px[i + k]).sort((a, b) => a - b)
      return v[Math.floor(v.length / 2)]
    }
    const m: [number, number, number] = [median(0), median(1), median(2)]
    const near = opaque.filter((i) => Math.hypot(px[i] - m[0], px[i + 1] - m[1], px[i + 2] - m[2]) < 40).length / opaque.length
    if (near > 0.7) {
      bg = m
      bgKind = lum(...m) > 0.75 ? 'light' : 'color'
    }
  }

  const isContent = (i: number) => {
    if (px[i + 3] < 16) return false
    if (!bg || bgKind === 'color') return bgKind === 'color' ? Math.hypot(px[i] - bg![0], px[i + 1] - bg![1], px[i + 2] - bg![2]) > 40 : true
    return Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]) > 40
  }

  // ---- 2. Rand wegschneiden ----
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!isContent((y * w + x) * 4)) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  if (maxX < 0) {
    minX = 0
    minY = 0
    maxX = w - 1
    maxY = h - 1
  }
  // Logo mit eigenem farbigem Hintergrund (z. B. Volksbank-Quadrat): nur außen
  // Weißes/Transparentes weg, die farbige Fläche gehört zum Logo.
  if (bgKind === 'color' || bgKind === 'none') {
    minX = 0
    minY = 0
    maxX = w - 1
    maxY = h - 1
  }
  const margin = Math.round(Math.max(maxX - minX, maxY - minY) * 0.01)
  minX = Math.max(0, minX - margin)
  minY = Math.max(0, minY - margin)
  maxX = Math.min(w - 1, maxX + margin)
  maxY = Math.min(h - 1, maxY + margin)
  const cw = maxX - minX + 1
  const ch = maxY - minY + 1
  const out = document.createElement('canvas')
  out.width = cw
  out.height = ch
  const octx = out.getContext('2d')!
  const crop = ctx.getImageData(minX, minY, cw, ch)
  const c = crop.data

  // ---- Heller Hintergrund → durchsichtig (Farbe zu Transparenz) ----
  if (bgKind === 'light' && bg) {
    for (let i = 0; i < c.length; i += 4) {
      const d = Math.hypot(c[i] - bg[0], c[i + 1] - bg[1], c[i + 2] - bg[2])
      const a = Math.min(1, d / 90)
      if (a >= 1) continue
      if (a <= 0.02) {
        c[i + 3] = 0
        continue
      }
      for (let k = 0; k < 3; k++) c[i + k] = Math.max(0, Math.min(255, (c[i + k] - bg[k] * (1 - a)) / a))
      c[i + 3] = Math.round(c[i + 3] * a)
    }
  }
  octx.putImageData(crop, 0, 0)

  // ---- 3. Hell oder dunkel? ----
  let content = 0
  let dark = 0
  const buckets = new Map<string, { n: number; r: number; g: number; b: number; s: number }>()
  for (let i = 0; i < c.length; i += 16) {
    if (c[i + 3] < 128) continue
    if (bgKind === 'color' && bg && Math.hypot(c[i] - bg[0], c[i + 1] - bg[1], c[i + 2] - bg[2]) < 40) continue
    content++
    const L = lum(c[i], c[i + 1], c[i + 2])
    if (L < 0.2) dark++
    // ---- 4. Farben sammeln (ohne Weiß, Schwarz, Grau und halbdurchsichtige Kanten) ----
    if (c[i + 3] < 240) continue
    const { s, l } = hsl(c[i], c[i + 1], c[i + 2])
    if (s < 0.3 || l < 0.1 || l > 0.82) continue
    const key = `${c[i] >> 5}-${c[i + 1] >> 5}-${c[i + 2] >> 5}`
    const b = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0, s: 0 }
    b.n++
    b.r += c[i]
    b.g += c[i + 1]
    b.b += c[i + 2]
    b.s += s
    buckets.set(key, b)
  }
  // Ähnliche Farben zusammenfassen, häufigste zuerst.
  const merged: { n: number; r: number; g: number; b: number; s: number }[] = []
  for (const b of [...buckets.values()].sort((x, y) => y.n - x.n)) {
    const avg = [b.r / b.n, b.g / b.n, b.b / b.n]
    const hit = merged.find((m) => Math.hypot(m.r / m.n - avg[0], m.g / m.n - avg[1], m.b / m.n - avg[2]) < 60)
    if (hit) {
      hit.n += b.n
      hit.r += b.r
      hit.g += b.g
      hit.b += b.b
      hit.s += b.s
    } else merged.push({ ...b })
  }
  // Nur Farben, die einen nennenswerten Teil des Logos ausmachen (Kanten-Mischtöne fallen weg).
  const minShare = Math.max(1, content * 0.06)
  const colors = merged
    .filter((m) => m.n >= minShare)
    .sort((x, y) => y.n - x.n)
    .slice(0, 4)
  // Akzent fürs Welcome: kräftig und hell genug, um auf dunklem Grund zu leuchten.
  const accentScore = (m: { n: number; r: number; g: number; b: number; s: number }) => {
    const { l } = hsl(m.r / m.n, m.g / m.n, m.b / m.n)
    return (m.s / m.n) * Math.sqrt(m.n) * (l >= 0.35 ? 1 : 0.25)
  }
  const accent = colors.length ? [...colors].sort((x, y) => accentScore(y) - accentScore(x))[0] : null
  if (bg && bgKind === 'color') {
    const { s } = hsl(...bg)
    if (s >= 0.25 && !colors.some((m) => Math.hypot(m.r / m.n - bg![0], m.g / m.n - bg![1], m.b / m.n - bg![2]) < 60))
      colors.unshift({ n: content, r: bg[0] * content, g: bg[1] * content, b: bg[2] * content, s: s * content })
  }

  const detected: LogoMode = bgKind === 'color' || bgKind === 'none' ? 'own' : content > 0 && dark / content > 0.12 ? 'plate' : 'direct'
  const style: LogoStyle = {
    version: 1,
    mode: previous?.mode ?? 'auto',
    detected,
    padding: previous?.padding ?? DEFAULT_PADDING,
    colors: colors.map((m) => hex(m.r / m.n, m.g / m.n, m.b / m.n)),
    accent: accent ? hex(accent.r / accent.n, accent.g / accent.n, accent.b / accent.n) : null,
    background: bgKind === 'color' && bg ? hex(...bg) : null,
  }

  const blob = await new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG konnte nicht erzeugt werden.'))), 'image/png'))
  return { blob, previewUrl: URL.createObjectURL(blob), style }
}
