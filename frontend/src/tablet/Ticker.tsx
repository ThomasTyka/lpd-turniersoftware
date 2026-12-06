import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, type Ticker as TickerData } from '../api'
import { STAGE_W } from './TabletParts'
import { useRecordQueue } from '../records'
import { CLIP_STATE_EVENT, clipActive } from './ClipOverlay'

/** Fest in Pixel pro Sekunde – kurze und lange Meldungen laufen gleich schnell (P3-11). */
export const TICKER_PX_PER_SECOND = 120

/** Die Live-Verbindung des Tablets meldet „tickerUpdated“ über dieses Fenster-Ereignis. */
export const TICKER_UPDATED_EVENT = 'lpd-ticker-updated'

const POLL_MS = 10000

/** „{countdown}“ → „12 Minuten“ bis zur Zielzeit. */
export function fillCountdown(text: string, targetAt: string | null, now = Date.now()): string {
  if (!text.includes('{countdown}')) return text
  if (!targetAt) return text.replace('{countdown}', '')
  const minutes = Math.ceil((new Date(targetAt).getTime() - now) / 60000)
  const label = minutes <= 0 ? 'Kürze' : minutes === 1 ? '1 Minute' : `${minutes} Minuten`
  return text.replace('{countdown}', label)
}

type Item = { key: string; text: string; tone: 'technical' | 'announcement'; repeat: number | null }

/**
 * Laufzeile oben am Tablet (P3-10, P3-11, P3-12). Ohne Meldung erscheint
 * nichts – dann bleibt die normale Kopfzeile mit dem Eventnamen stehen.
 * Rangfolge: 1. Technik-Meldung (rot, läuft bis gelöst/quittiert),
 * 2. Durchsage (3× oder bis „Beenden“), 3. Rekorde (P2-22; warten während
 * Technik/Durchsage und während eines Clips: erst Clip, dann Rekord).
 */
export function Ticker({ eventId }: { eventId: string }) {
  const [data, setData] = useState<TickerData | null>(null)
  // Durchsagen, die ihre Durchläufe schon hinter sich haben.
  const [finished, setFinished] = useState<Set<string>>(new Set())
  const [iteration, setIteration] = useState(0)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      api
        .getTicker(eventId)
        .then((t) => {
          if (!cancelled) setData(t)
        })
        .catch(() => {})
    load()
    const interval = setInterval(load, POLL_MS)
    window.addEventListener(TICKER_UPDATED_EVENT, load)
    return () => {
      cancelled = true
      clearInterval(interval)
      window.removeEventListener(TICKER_UPDATED_EVENT, load)
    }
  }, [eventId])

  let item: Item | null = null
  if (data && data.technical.length > 0) {
    item = {
      key: `t-${data.technical.map((m) => m.id).join(',')}`,
      text: data.technical.map((m) => m.text).join('   ·   '),
      tone: 'technical',
      repeat: null,
    }
  } else if (data?.announcement && !finished.has(data.announcement.id)) {
    const a = data.announcement
    item = { key: `a-${a.id}`, text: fillCountdown(a.text, a.targetAt), tone: 'announcement', repeat: a.repeat }
  }

  const itemKey = item?.key
  useEffect(() => {
    setIteration(0)
  }, [itemKey])

  // Clip am Board läuft → Rekord wartet.
  const [clipRunning, setClipRunning] = useState(clipActive())
  useEffect(() => {
    const update = () => setClipRunning(clipActive())
    window.addEventListener(CLIP_STATE_EVENT, update)
    return () => window.removeEventListener(CLIP_STATE_EVENT, update)
  }, [])
  const record = useRecordQueue(item !== null || clipRunning)

  if (!item && record) {
    return (
      <div className="t-ticker t-ticker-record" data-testid="ticker" data-tone="record">
        <span key={record.key} className="t-record-phase">
          {record.text}
        </span>
      </div>
    )
  }
  if (!item) return null

  const done = () => {
    const next = iteration + 1
    if (item && item.repeat !== null && next >= item.repeat) {
      if (data?.announcement) setFinished((f) => new Set(f).add(data.announcement!.id))
      return
    }
    setIteration(next)
  }

  return <TickerRun key={`${item.key}-${iteration}`} text={item.text} tone={item.tone} onDone={done} />
}

function TickerRun({ text, tone, onDone }: { text: string; tone: Item['tone']; onDone: () => void }) {
  const textRef = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number | null>(null)

  useLayoutEffect(() => {
    setWidth(textRef.current?.offsetWidth ?? 0)
  }, [text])

  const distance = STAGE_W + (width ?? 0)
  const seconds = distance / TICKER_PX_PER_SECOND

  return (
    <div className={`t-ticker t-ticker-${tone}`} data-testid="ticker" data-tone={tone}>
      <span
        ref={textRef}
        className="t-ticker-text"
        onAnimationEnd={onDone}
        style={
          width === null
            ? { visibility: 'hidden' }
            : ({
                // Animation erst starten, wenn die Textbreite gemessen ist.
                animationName: 't-ticker',
                animationDuration: `${seconds}s`,
                '--t-from': `${STAGE_W}px`,
                '--t-to': `${-(width ?? 0)}px`,
              } as React.CSSProperties)
        }
      >
        {text}
      </span>
    </div>
  )
}
