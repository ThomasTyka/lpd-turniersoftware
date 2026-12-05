import { useEffect, useRef, useState } from 'react'
import { BoardClaimRejectedError, api, type DevicePairing, type EventBranding, type PairingBoard } from '../api'
import { retryUntilSuccess } from '../realtime'
import { Numpad, TabletFrame, TopBar, useNumpad } from './TabletParts'

/** Wie oft ein wartendes Tablet nachfragt, ob das belegte Board frei geworden ist (E-39). */
const BUSY_RETRY_MS = 5000

/**
 * „WELCHES BOARD?“ (P1-31, E-36, E-39): Der Mitarbeiter tippt die
 * Boardnummer ein, das Tablet koppelt sich damit an das Board im aktiven
 * Event. Ist das Board mit einem eingeschalteten Tablet belegt, gibt es kein
 * Übernehmen – das Tablet wartet und verbindet sich von selbst, sobald das
 * andere Tablet aus ist.
 */
export function BoardPickerScreen({
  eventId,
  clientDeviceId,
  branding,
  notice,
  currentBoardNumber,
  onPaired,
  onCancel,
}: {
  eventId: string
  clientDeviceId: string
  branding: EventBranding | null
  /** Hinweis oben, z. B. „Board 3 ist jetzt mit einem anderen Tablet verbunden.“ */
  notice?: string | null
  /** Beim „Board wechseln“: das bisherige Board (für den Zurück-Knopf). */
  currentBoardNumber?: number | null
  onPaired: (pairing: DevicePairing, boardNumber: number) => void
  /** Nur beim „Board wechseln“: zurück zum bisherigen Board. */
  onCancel?: () => void
}) {
  const [boards, setBoards] = useState<PairingBoard[] | null>(null)
  const maxBoard = boards && boards.length > 0 ? Math.max(...boards.map((b) => b.number)) : 999
  const pad = useNumpad(maxBoard)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Board, auf das gewartet wird, weil dort noch ein Tablet eingeschaltet ist (E-39).
  const [waitingFor, setWaitingFor] = useState<number | null>(null)
  const waitingRef = useRef<number | null>(null)
  waitingRef.current = waitingFor

  useEffect(() => {
    let cancelled = false
    retryUntilSuccess(() => api.getPairingBoards(eventId), () => cancelled).then((b) => {
      if (!cancelled && b) setBoards([...b].sort((x, y) => x.number - y.number))
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  const claim = async (boardNumber: number) => {
    setSending(true)
    try {
      const pairing = await api.claimBoard(eventId, clientDeviceId, boardNumber)
      setWaitingFor(null)
      setError(null)
      onPaired(pairing, boardNumber)
    } catch (err) {
      if (err instanceof BoardClaimRejectedError && err.code === 'board_busy') {
        setError(err.message)
        setWaitingFor(boardNumber)
      } else if (err instanceof BoardClaimRejectedError) {
        setWaitingFor(null)
        setError(err.message)
      } else {
        // Offline: Hinweis zeigen; beim Warten auf ein belegtes Board wird weiter versucht.
        setError('Keine Verbindung zum Laptop – bitte WLAN prüfen.')
      }
    } finally {
      setSending(false)
    }
  }

  // Wartet auf ein belegtes Board und verbindet sich, sobald es frei ist.
  useEffect(() => {
    if (waitingFor === null) return
    const interval = setInterval(() => {
      if (waitingRef.current !== null) claim(waitingRef.current)
    }, BUSY_RETRY_MS)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingFor])

  const submit = () => {
    if (pad.value === '' || sending) return
    setError(null)
    claim(Number(pad.value))
  }

  const stopWaiting = () => {
    setWaitingFor(null)
    setError(null)
    pad.setValue('')
  }

  const range =
    boards === null ? '' : boards.length === 0 ? 'Noch keine Boards angelegt' : boards.length === 1 ? `Board ${boards[0].number}` : `Boards ${boards[0].number}–${boards[boards.length - 1].number}`

  return (
    <TabletFrame>
      <div className="t-stripe" />
      <div data-testid="board-picker" style={{ flex: 1, boxSizing: 'border-box', padding: '14px 26px 24px', display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        <TopBar eventId={eventId} branding={branding} />

        <div style={{ height: 70, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="t-title">WELCHES BOARD?</span>
          {onCancel && currentBoardNumber != null && (
            <span className="t-chrom" style={{ fontSize: 26 }}>
              BISHER BOARD {currentBoardNumber}
            </span>
          )}
        </div>

        {notice && (
          <div data-testid="board-notice" className="t-pick-notice">
            {notice}
          </div>
        )}

        <div className="t-pick-value" data-testid="board-number" style={{ color: pad.value === '' ? '#5a626b' : '#ffd23a' }}>
          {pad.value === '' ? '–' : pad.value}
        </div>
        <div className="t-hint" style={{ fontSize: 24 }}>
          {range}
        </div>

        <div style={{ minHeight: 96, flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6, textAlign: 'center' }}>
          {error && (
            <div data-testid="board-error" style={{ fontSize: 28, fontWeight: 800, color: waitingFor !== null ? '#ffe07a' : '#ff8a8a' }}>
              {error}
            </div>
          )}
          {waitingFor !== null && (
            <div data-testid="board-waiting" className="t-hint" style={{ fontSize: 24 }}>
              Warte, bis Board {waitingFor} frei ist … das Tablet verbindet sich dann von selbst.
            </div>
          )}
        </div>

        <div style={{ flex: 1 }} />

        {waitingFor === null ? (
          <>
            <Numpad onPress={pad.press} height={387} />
            <div style={{ display: 'grid', gridTemplateColumns: onCancel ? '1fr 2fr' : '1fr', gap: 12, flex: 'none' }}>
              {onCancel && (
                <button type="button" className="t-btn t-btn-neutral" style={{ height: 110, fontSize: 34 }} onClick={onCancel}>
                  ZURÜCK
                </button>
              )}
              <button
                type="button"
                className="t-btn t-btn-gold t-btn-enter"
                data-testid="board-submit"
                style={{ height: 110, fontSize: 46 }}
                disabled={pad.value === '' || sending}
                onClick={submit}
              >
                {sending ? 'VERBINDE …' : 'WEITER'}
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="t-btn t-btn-neutral" data-testid="board-cancel-wait" style={{ height: 110, fontSize: 38, flex: 'none' }} onClick={stopWaiting}>
            ABBRECHEN
          </button>
        )}
      </div>
    </TabletFrame>
  )
}
