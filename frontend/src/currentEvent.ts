import { useEffect, useState } from 'react'
import { api } from './api'

/** Abfragetakt für „welches Event ist aktiv?“ (P1-11): Umschalten wirkt spätestens nach 5 s. */
export const CURRENT_EVENT_POLL_MS = 5000

export interface CurrentEventState {
  /** undefined = erste Antwort steht noch aus, null = kein Event aktiv. */
  eventId: string | null | undefined
  /** Turnierleitung (Laptop) gerade nicht erreichbar. */
  offline: boolean
}

/**
 * Folgt dem aktiven Event (P1-11): fragt alle 5 s nach, ohne Zeitlimit.
 * Bei Netzfehlern bleibt das zuletzt bekannte Event stehen (die Ansicht
 * verbindet sich selbst neu); nur ohne bekanntes Event zeigt der
 * Wartebildschirm „warte nur noch auf die Turnierleitung“.
 */
export function useCurrentEvent(): CurrentEventState {
  const [state, setState] = useState<CurrentEventState>({ eventId: undefined, offline: false })

  useEffect(() => {
    let cancelled = false
    const check = () => {
      api
        .getCurrentEventId()
        .then((id) => {
          if (!cancelled) setState((s) => (s.eventId === id && !s.offline ? s : { eventId: id, offline: false }))
        })
        .catch(() => {
          if (!cancelled) setState((s) => (s.offline ? s : { ...s, offline: true }))
        })
    }
    check()
    const interval = setInterval(check, CURRENT_EVENT_POLL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return state
}
