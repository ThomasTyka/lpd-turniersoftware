import { useEffect, useState } from 'react'
import { api, type DevicePairing, type EventBranding } from '../api'
import { getOrCreateClientDeviceId } from '../deviceId'
import { retryUntilSuccess } from '../realtime'
import { TabletScoreEntry } from '../TabletScoreEntry'
import { BoardPickerScreen } from './BoardPickerScreen'
import { TabletFrame } from './TabletParts'

/** Merkt sich pro Event das Board des Tablets – für den Hinweis, wenn es abgelöst wurde (P1-33). */
function lastBoardKey(eventId: string) {
  return `lpd_last_board_${eventId}`
}

function lostNotice(eventId: string): string {
  const last = localStorage.getItem(lastBoardKey(eventId))
  localStorage.removeItem(lastBoardKey(eventId))
  return last ? `Board ${last} ist jetzt mit einem anderen Tablet verbunden.` : 'Dieses Tablet ist mit keinem Board mehr verbunden.'
}

/**
 * Tablet am Board (P1-31, E-36, E-39): Ohne Kopplung im aktiven Event fragt
 * das Tablet „WELCHES BOARD?“, danach kommt die Spielansicht (Paket 2).
 * Zwischen den Spielen geht es über „Board wechseln“ zurück zur Boardnummer.
 * Wurde das Board inzwischen von einem anderen Tablet benutzt (weil dieses
 * aus war), zeigt das Tablet das an und fragt die Boardnummer neu (P1-33).
 */
export function TabletPairing({ eventId }: { eventId: string }) {
  const [clientDeviceId] = useState(() => getOrCreateClientDeviceId('Tablet'))
  const [pairing, setPairing] = useState<DevicePairing | null | undefined>(undefined)
  const [branding, setBranding] = useState<EventBranding | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // Beim „Board wechseln“: das bisherige Board; undefined = es wird nicht gewechselt.
  const [changingFrom, setChangingFrom] = useState<number | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    retryUntilSuccess(() => api.getDevicePairing(eventId, clientDeviceId), () => cancelled).then((result) => {
      if (cancelled || result === undefined) return
      // Hatte das Tablet in diesem Event ein Board und hat es nicht mehr: ablöst.
      if (result === null && localStorage.getItem(lastBoardKey(eventId))) setNotice(lostNotice(eventId))
      setPairing(result)
    })
    retryUntilSuccess(() => api.getBranding(eventId), () => cancelled).then((result) => {
      if (!cancelled && result) setBranding(result)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, clientDeviceId])

  if (pairing === undefined) {
    return (
      <TabletFrame>
        <div className="t-stripe" />
        <div className="t-hint" style={{ margin: 'auto', fontSize: 28 }}>
          Lädt…
        </div>
      </TabletFrame>
    )
  }

  if (pairing && changingFrom === undefined) {
    return (
      <TabletScoreEntry
        key={pairing.boardId}
        eventId={eventId}
        clientDeviceId={clientDeviceId}
        boardId={pairing.boardId}
        onChangeBoard={(boardNumber) => setChangingFrom(boardNumber)}
        onLostPairing={() => {
          setNotice(lostNotice(eventId))
          setPairing(null)
        }}
      />
    )
  }

  return (
    <BoardPickerScreen
      eventId={eventId}
      clientDeviceId={clientDeviceId}
      branding={branding}
      notice={notice}
      currentBoardNumber={changingFrom}
      onPaired={(next, boardNumber) => {
        localStorage.setItem(lastBoardKey(eventId), String(boardNumber))
        setNotice(null)
        setChangingFrom(undefined)
        setPairing(next)
      }}
      onCancel={pairing ? () => setChangingFrom(undefined) : undefined}
    />
  )
}
