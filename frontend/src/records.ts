import { createContext, useEffect, useState } from 'react'

/**
 * Rekord-Einblendung (P2-22): „Neuer höchster Wurf“ / „Neues höchstes
 * Ergebnis“ / „180!“ → Name + Punkte → Lobwort, je ca. 1,2 s (zusammen
 * 3–4 s), 3 Wiederholungen, dann wieder der Eventname. Mehrere Rekorde
 * laufen nacheinander.
 */
export interface RecordEvent {
  kind: 'throw' | 'game' | '180'
  playerName: string
  score: number
  boardNumber: number
  gameId: string
}

/** Die Live-Verbindung meldet „recordSet“ über dieses Fenster-Ereignis. */
export const RECORD_EVENT = 'lpd-record'

export const RECORD_PHASE_MS = 1200
export const RECORD_REPEATS = 3

const PRAISE = ['Mega!', 'Stark!', 'Lecker Darts!', 'Wahnsinn!', 'Bärenstark!', 'Klasse!', 'Granate!', 'Sensationell!']

export function recordPhases(r: RecordEvent): string[] {
  const head = r.kind === '180' ? '180!' : r.kind === 'game' ? 'Neues höchstes Ergebnis' : 'Neuer höchster Wurf'
  const who = r.kind === '180' ? r.playerName : `${r.playerName} · ${r.score}`
  // Lobwort fest pro Rekord (nicht bei jeder Wiederholung neu).
  const praise = PRAISE[(r.playerName.length + r.score) % PRAISE.length]
  return [head, who, praise]
}

export interface ShownRecord {
  key: string
  text: string
  phase: number
  kind: RecordEvent['kind']
}

/**
 * Warteschlange der Rekorde. `paused` hält an (z. B. während Durchsage,
 * Technik-Meldung oder Clip); ein laufender Rekord läuft zu Ende.
 */
export function useRecordQueue(paused: boolean): ShownRecord | null {
  const [queue, setQueue] = useState<{ key: string; record: RecordEvent }[]>([])
  const [step, setStep] = useState(0)

  useEffect(() => {
    const onRecord = (e: Event) => {
      const record = (e as CustomEvent<RecordEvent>).detail
      const key = `${record.kind}-${record.gameId}-${record.playerName}-${record.score}-${Date.now()}`
      setQueue((q) => [...q, { key, record }])
    }
    window.addEventListener(RECORD_EVENT, onRecord)
    return () => window.removeEventListener(RECORD_EVENT, onRecord)
  }, [])

  const current = queue[0] ?? null
  const running = current !== null && (step > 0 || !paused)

  useEffect(() => {
    if (!running) return
    const total = RECORD_REPEATS * 3
    const timer = setTimeout(() => {
      if (step + 1 >= total) {
        setStep(0)
        setQueue((q) => q.slice(1))
      } else setStep(step + 1)
    }, RECORD_PHASE_MS)
    return () => clearTimeout(timer)
  }, [running, step])

  if (!current || !running) return null
  const phases = recordPhases(current.record)
  return { key: `${current.key}-${step}`, text: phases[step % 3], phase: step % 3, kind: current.record.kind }
}

/** Leinwand: aktueller Rekord für den Titel (null = Eventname). */
export const RecordContext = createContext<ShownRecord | null>(null)
