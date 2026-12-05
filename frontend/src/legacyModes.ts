import { useEffect, useState } from 'react'

/**
 * Schalter der Turnierleitung für Dinge, die in v2 Stufe 1 ausgeblendet sind.
 * Gespeichert auf diesem Laptop (gilt für alle Events), Standard: aus.
 *
 * - E-01: X01 und Teams sind im Code vorhanden, in v2 aber ausgeblendet.
 * - Stufe 2: Board-Monitore (S-01/S-03) – Bereich im Reiter Geräte
 *   ausgeblendet, bis die neue Boardanlage kommt (Thomas 05.12.2026).
 */
const KEY_LEGACY = 'lpd_show_x01_teams'
const KEY_STAGE2 = 'lpd_show_stage2_monitors'
const CHANGED = 'lpd-legacy-modes-changed'

function read(key: string): boolean {
  return localStorage.getItem(key) === '1'
}

function useFlag(key: string): [boolean, (show: boolean) => void] {
  const [show, setShow] = useState(() => read(key))

  useEffect(() => {
    const sync = () => setShow(read(key))
    window.addEventListener(CHANGED, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CHANGED, sync)
      window.removeEventListener('storage', sync)
    }
  }, [key])

  const update = (next: boolean) => {
    if (next) localStorage.setItem(key, '1')
    else localStorage.removeItem(key)
    window.dispatchEvent(new Event(CHANGED))
  }

  return [show, update]
}

export function readShowLegacyModes(): boolean {
  return read(KEY_LEGACY)
}

/** E-01: „X01 und Teams anzeigen“. */
export function useShowLegacyModes(): [boolean, (show: boolean) => void] {
  return useFlag(KEY_LEGACY)
}

/** „Board-Monitore (Stufe 2) anzeigen“. */
export function useShowStage2Monitors(): [boolean, (show: boolean) => void] {
  return useFlag(KEY_STAGE2)
}
