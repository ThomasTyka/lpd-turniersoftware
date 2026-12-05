import type { DeviceType } from './api'

// Not scoped by eventId - a physical device (TV-stick or Tablet) keeps the
// exact same clientDeviceId across every event it's ever used for, not just
// the one it was first set up on. Gives each stick a fixed, recognizable
// identity (and thus a fixed "Warte auf Zuweisung" short code) that stays
// the same event after event, instead of a fresh random one every time.
function storageKey(type: DeviceType) {
  return `lpd_device_id_${type}`
}

// crypto.randomUUID() only exists in secure contexts (HTTPS or localhost) -
// real event devices reach the server over plain http:// on its LAN IP,
// where it's simply undefined and throws. This id only needs to be locally
// unique per device, not cryptographically random, so a Math.random()-based
// UUID v4 is a fine fallback.
function generateUuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function getOrCreateClientDeviceId(type: DeviceType): string {
  const key = storageKey(type)
  const existing = localStorage.getItem(key)
  if (existing) return existing
  const generated = generateUuid()
  localStorage.setItem(key, generated)
  return generated
}
