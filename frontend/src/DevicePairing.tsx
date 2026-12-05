import { useEffect, useState } from 'react'
import { api, type DevicePairing as Pairing, type EventBranding } from './api'
import logo from './assets/logo-full-transparent.svg'
import { getOrCreateClientDeviceId } from './deviceId'
import { LiveBoardView, brandingColors } from './LiveGameView'
import { QrCode, useServerOrigin } from './QrCode'
import { retryUntilSuccess } from './realtime'
import { DANGER } from './theme'

/**
 * Kopplung eines Board-Monitors (Stufe 2, unverändert aus v1 – S-03). Kein
 * Login: Das Gerät erkennt sich an einer lokal gespeicherten Kennung.
 * Erreicht über ?boardmonitor=<eventId>.
 *
 * Der Monitor wählt nie selbst: Er zeigt „Warte auf Zuweisung“ mit Code,
 * die Turnierleitung weist ihn einem Board zu, danach springt er direkt in
 * die Board-Ansicht.
 *
 * Tablets laufen seit Paket 1c über die Boardnummer am Tablet
 * (tablet/TabletPairing.tsx, P1-31, E-36, E-39); die frühere Tablet-PIN ist
 * entfallen (E-05).
 */
export function DevicePairing({ eventId }: { eventId: string }) {
  const type = 'Monitor' as const
  const [clientDeviceId] = useState(() => getOrCreateClientDeviceId(type))
  const [pairing, setPairing] = useState<Pairing | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [branding, setBranding] = useState<EventBranding | null>(null)
  // Set once the Regie has assigned this device a board (see the polling
  // effect below) - the auto-pair effect then pairs it straight away.
  const [remotelyAssignedBoardId, setRemotelyAssignedBoardId] = useState<string | null>(null)
  // Short, human-readable form of this device's own id, shown large (plus
  // as a QR code) on the "Warte auf Zuweisung" screen so an operator can
  // recognize *this* physical screen in the Regie's device list without
  // needing to scan anything - purely derived, no extra request needed.
  const shortCode = clientDeviceId.replace(/-/g, '').slice(0, 4).toUpperCase()
  const serverOrigin = useServerOrigin()

  // Retried until it works (E-18) - a device that boots before the WLAN
  // is up would otherwise stay on "Lädt…" forever.
  useEffect(() => {
    let cancelled = false
    retryUntilSuccess(() => api.getDevicePairing(eventId, clientDeviceId), () => cancelled).then((result) => {
      if (!cancelled && result !== undefined) setPairing(result)
    })
    retryUntilSuccess(() => api.getBranding(eventId), () => cancelled).then((result) => {
      if (!cancelled && result) setBranding(result)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, clientDeviceId])

  // While this device is sitting on the unpaired screen, the Regie may
  // assign it a board directly - poll for that.
  useEffect(() => {
    // Nur wenn sicher feststeht, dass das Gerät nicht gekoppelt ist – nicht
    // schon, während die Kopplung noch abgefragt wird (undefined).
    if (pairing !== null) return

    let cancelled = false
    const interval = setInterval(() => {
      api
        .getDevicePairing(eventId, clientDeviceId)
        .then((result) => {
          if (!cancelled && result) setRemotelyAssignedBoardId(result.boardId)
        })
        .catch(() => {})
    }, 3000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [eventId, clientDeviceId, pairing])

  // An unassigned device announces itself every 15s so the Regie's
  // "Warten auf Zuweisung" panel can see and assign it - see
  // UnassignedDeviceTracker on the backend. Stops once paired.
  useEffect(() => {
    // Nur melden, wenn sicher feststeht, dass das Gerät nicht gekoppelt ist –
    // sonst meldete sich jedes gekoppelte Gerät bei jedem Laden kurz als
    // „wartet auf Zuweisung“ (45 s in der Liste der Turnierleitung, F-03).
    if (pairing !== null) return

    let cancelled = false
    const announce = () => {
      if (!cancelled) api.announceUnassignedDevice(eventId, clientDeviceId, type, shortCode).catch(() => {})
    }
    announce()
    const interval = setInterval(announce, 15000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [eventId, clientDeviceId, type, pairing, shortCode])

  // If this pairing has a time window, checks every 30s whether it's still
  // valid server-side. Once it expires, the device falls back to the
  // waiting screen on its own rather than needing a manual reload.
  useEffect(() => {
    if (!pairing?.expiresAt) return

    const check = () => {
      api
        .getDevicePairing(eventId, clientDeviceId)
        .then((current) => {
          if (!current) setPairing(null)
        })
        .catch(() => {})
    }
    const interval = setInterval(check, 30000)
    return () => clearInterval(interval)
  }, [eventId, clientDeviceId, pairing])

  const pair = async (boardId: string) => {
    setError(null)
    try {
      setPairing(await api.pairDevice(eventId, clientDeviceId, type, boardId, false))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  // The Regie's assignment already created the pairing server-side; this
  // just switches the screen over to the live board view.
  useEffect(() => {
    if (!remotelyAssignedBoardId || pairing) return
    pair(remotelyAssignedBoardId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remotelyAssignedBoardId, pairing])

  const { primary, secondary } = brandingColors(branding)
  const logoSrc = branding?.hasLogo ? api.logoUrl(eventId, branding?.logoVersion) : logo

  if (pairing === undefined) return <p>Lädt…</p>

  if (pairing) {
    const pairingUrl = serverOrigin ? `${serverOrigin}/?tablet=${eventId}&board=${pairing.boardId}` : null
    return <LiveBoardView boardId={pairing.boardId} eventId={eventId} clientDeviceId={clientDeviceId} pairingUrl={pairingUrl} />
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1.2rem',
        padding: '2rem 1.2rem',
        background: secondary,
        color: primary,
        fontFamily: 'var(--lpd-font)',
        textAlign: 'center',
      }}
    >
      <img src={logoSrc} alt="Logo" height={56} />
      {error && (
        <p role="alert" style={{ color: DANGER }}>
          {error}
        </p>
      )}
      <h1 style={{ fontSize: '1.4rem', margin: 0 }}>Warte auf Zuweisung</h1>
      <QrCode value={`${eventId}:${clientDeviceId}`} />
      <p style={{ fontSize: '2rem', letterSpacing: '0.3em', margin: 0, fontWeight: 700 }}>{shortCode}</p>
      <p style={{ margin: 0, opacity: 0.75, maxWidth: '22rem' }}>
        In der Regie unter "Geräte" mit diesem Code einem Board zuweisen - hier ist keine weitere Eingabe nötig.
      </p>
    </main>
  )
}
