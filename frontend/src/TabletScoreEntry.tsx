import { useEffect, useRef, useState } from 'react'
import type * as signalR from '@microsoft/signalr'
import { TurnRejectedError, api, type EventBranding, type Game } from './api'
import {
  applyPendingTurns,
  newClientTurnId,
  nextRoundIndex,
  readQueue,
  writeQueue,
  type PendingTurn,
} from './pendingTurns'
import { createLiveConnection, retryUntilSuccess, type ConnectionState } from './realtime'
import { CeremonyScreen } from './tablet/CeremonyScreen'
import { ClipOverlay } from './tablet/ClipOverlay'
import { RECORD_EVENT, type RecordEvent } from './records'
import { CorrectionScreen } from './tablet/CorrectionScreen'
import { GameScreen } from './tablet/GameScreen'
import { KO_UPDATED_EVENT, KoBoardScreen } from './tablet/KoScreens'
import { NewGameScreen } from './tablet/NewGameScreen'
import { RejectedTurnBanner, StatusBadge, TabletFrame } from './tablet/TabletParts'
import { Ticker, TICKER_UPDATED_EVENT } from './tablet/Ticker'

/**
 * Tablet am Board (Paket 2, P2-01 bis P2-15) – eine Ansicht für alle Events.
 * Bildschirme nach den Vorlagen docs/assets/LPD-Tablet-Spiel-final und
 * LPD-Tablet-Ablauf-final: Neues Spiel → Spiel → (Korrigieren) →
 * Siegerehrung → „Spiel beenden“ → Neues Spiel.
 *
 * Kein Login: berechtigt nur über die Kopplung mit dem Board. Der Spielstand
 * liegt auf dem Server (G-05); jeder Wurf geht über die Offline-Warteschlange
 * mit Kennung (E-17), die Live-Verbindung verbindet ohne Zeitlimit neu (E-18).
 */
export function TabletScoreEntry({
  eventId,
  clientDeviceId,
  boardId,
  onChangeBoard,
  onLostPairing,
}: {
  eventId: string
  clientDeviceId: string
  boardId: string
  /** „Board wechseln“ zwischen den Spielen (P1-31) – mit der bisherigen Boardnummer. */
  onChangeBoard?: (boardNumber: number | null) => void
  /** Das Board gehört inzwischen einem anderen Tablet (P1-33, E-39). */
  onLostPairing?: () => void
}) {
  // Letzter vom Server bestätigter Stand. Angezeigt wird dieser Stand plus
  // die noch wartenden Würfe (E-17).
  const [serverGame, setGame] = useState<Game | null | undefined>(undefined)
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting')
  const [branding, setBranding] = useState<EventBranding | null>(null)
  const [boardNumber, setBoardNumber] = useState<number | null>(null)
  const [correcting, setCorrecting] = useState(false)
  const connectionRef = useRef<signalR.HubConnection | null>(null)

  // ---- Offline-Warteschlange (E-17, P1-10) – unverändert aus Paket 1 ----
  const queueKey = `lpd_pending_turns_${clientDeviceId}`
  const [queue, setQueueState] = useState<PendingTurn[]>(() => readQueue(queueKey))
  const setQueue = (next: PendingTurn[]) => {
    writeQueue(queueKey, next)
    setQueueState(next)
  }
  const game = serverGame ? applyPendingTurns(serverGame, queue) : serverGame
  // Die Live-Verbindung kann nach einem WLAN-Abbruch noch eine Weile
  // „verbunden“ melden – ein fehlgeschlagenes Senden ist das schnellere Signal.
  const [lastSendFailed, setLastSendFailed] = useState(false)

  const flushingRef = useRef(false)
  const flushQueue = async () => {
    if (flushingRef.current) return
    flushingRef.current = true
    try {
      // localStorage ist hier maßgeblich, nicht der React-Zustand – ein Wurf,
      // der während des Sendens eingegeben wird, darf nicht verloren gehen.
      for (let current = readQueue(queueKey); current.length > 0 && !current[0].rejection; current = readQueue(queueKey)) {
        const next = current[0]
        try {
          const result = await api.submitTabletTurn(eventId, clientDeviceId, {
            playerId: next.playerId,
            score: next.score,
            clientTurnId: next.clientTurnId,
            gameId: next.gameId || undefined,
            roundIndex: next.roundIndex >= 0 ? next.roundIndex : undefined,
          })
          setGame(result.game)
          setLastSendFailed(false)
          setQueue(readQueue(queueKey).filter((t) => t.clientTurnId !== next.clientTurnId))
        } catch (err) {
          setLastSendFailed(!(err instanceof TurnRejectedError))
          if (err instanceof TurnRejectedError) {
            setQueue(
              readQueue(queueKey).map((t) =>
                t.clientTurnId === next.clientTurnId ? { ...t, rejection: { code: err.code, message: err.message } } : t,
              ),
            )
          }
          return
        }
      }
    } finally {
      flushingRef.current = false
    }
  }

  const submitTurn = (playerId: string, score: number) => {
    if (!game) return
    const entry = game.entries.find((e) => e.playerId === playerId)
    const turn: PendingTurn = {
      clientTurnId: newClientTurnId(),
      gameId: game.id,
      playerId,
      playerName: entry?.playerName ?? '',
      score,
      roundIndex: nextRoundIndex(game, playerId),
      createdAt: new Date().toISOString(),
    }
    setQueue([...readQueue(queueKey), turn])
    flushQueue()
  }

  const retryRejected = () => {
    const [head, ...rest] = readQueue(queueKey)
    if (!head) return
    setQueue([{ ...head, rejection: undefined }, ...rest])
    flushQueue()
  }

  const discardRejected = () => {
    setQueue(readQueue(queueKey).slice(1))
    flushQueue()
  }

  const offline = connectionState !== 'connected' || lastSendFailed
  // Korrekturen, Abbrechen, Spiel beenden und Neues Spiel ändern das Spiel
  // direkt auf dem Server – ohne Verbindung oder mit wartenden Würfen würden
  // sie die Reihenfolge durcheinanderbringen (E-19).
  const serverActionsLocked = connectionState !== 'connected' || queue.length > 0

  useEffect(() => {
    flushQueue()
    window.addEventListener('online', flushQueue)
    const interval = setInterval(() => {
      if (readQueue(queueKey).length > 0) flushQueue()
    }, 5000)
    return () => {
      window.removeEventListener('online', flushQueue)
      clearInterval(interval)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, clientDeviceId])

  useEffect(() => {
    let cancelled = false
    retryUntilSuccess(() => api.getBranding(eventId), () => cancelled).then((b) => {
      if (!cancelled && b) setBranding(b)
    })
    retryUntilSuccess(() => api.getPairingBoards(eventId), () => cancelled).then((boards) => {
      if (!cancelled && boards) setBoardNumber(boards.find((b) => b.id === boardId)?.number ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, boardId])

  useEffect(() => {
    let cancelled = false
    const loadInitial = async () => {
      const initial = await retryUntilSuccess(() => api.getCurrentGameForBoard(boardId), () => cancelled)
      if (cancelled || initial === undefined) return
      setGame(forTablet(initial))
    }
    loadInitial()

    // Nach jedem (Wieder-)Verbinden den aktuellen Stand neu holen (E-18).
    const refresh = async () => {
      const latest = await api.getCurrentGameForBoard(boardId).catch(() => undefined)
      if (cancelled || latest === undefined) return
      setGame((shown) => (shown === undefined ? shown : forTablet(latest)))
    }

    const stop = createLiveConnection({
      setup: (connection: signalR.HubConnection) => {
        // Ein Spiel, das woanders beendet wurde (automatisch, E-06), führt zurück zu „Neues Spiel“.
        connection.on('gameUpdated', (updated: Game) => setGame((shown) => (shown && shown.id !== updated.id ? shown : forTablet(updated))))
        connection.on('gameStarted', (started: Game) => setGame(started))
        connection.on('gameCancelled', () => setGame(null))
        // P3-10: neue Durchsage / Technik-Meldung → Laufzeile lädt neu.
        connection.on('tickerUpdated', () => window.dispatchEvent(new Event(TICKER_UPDATED_EVENT)))
        // Paket 5: Freigabe/Änderung im K.O.-Baum → Tablet schaut nach seinem nächsten Spiel.
        connection.on('koUpdated', () => window.dispatchEvent(new Event(KO_UPDATED_EVENT)))
        // P2-22: Rekord → Laufzeile.
        connection.on('recordSet', (record: RecordEvent) => window.dispatchEvent(new CustomEvent(RECORD_EVENT, { detail: record })))
      },
      onConnected: async (connection) => {
        // War das Tablet aus/offline, kann sein Board inzwischen ein anderes
        // Tablet haben (P1-33, E-39) – dann zurück zu „Welches Board?“.
        // Schlägt die Abfrage fehl (undefined), geht es normal weiter.
        const current = await api.getDevicePairing(eventId, clientDeviceId).catch(() => undefined)
        if (cancelled) return
        if (current === null || (current && current.boardId !== boardId)) {
          onLostPairing?.()
          return
        }
        connectionRef.current = connection
        await connection.invoke('JoinBoard', boardId)
        await connection.invoke('JoinEvent', eventId)
        await connection.invoke('RegisterDevice', clientDeviceId)
        await refresh()
        flushQueue()
      },
      onStateChange: (state) => {
        if (!cancelled) setConnectionState(state)
      },
    })

    return () => {
      cancelled = true
      // Spielansicht wird absichtlich verlassen (Board wechseln, abgelöst):
      // vorher abmelden, damit das nicht als Abbruch zählt (P1-32). Beim
      // Ausschalten oder WLAN-Verlust läuft das hier nicht – das zählt weiter.
      const connection = connectionRef.current
      connectionRef.current = null
      if (connection && connection.state === 'Connected') {
        connection
          .invoke('UnregisterDevice', clientDeviceId)
          .catch(() => {})
          .finally(stop)
      } else {
        stop()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId, clientDeviceId])

  // P1-32: alle 10 s die Antwortzeit zum Laptop messen; der Messwert geht
  // beim nächsten Mal mit, die Turnierleitung zeigt daraus die Verbindungsqualität.
  useEffect(() => {
    let lastRoundTripMs: number | null = null
    const interval = setInterval(async () => {
      const connection = connectionRef.current
      if (!connection || connection.state !== 'Connected') return
      const started = performance.now()
      try {
        await connection.invoke('Ping', clientDeviceId, lastRoundTripMs)
        lastRoundTripMs = Math.round(performance.now() - started)
      } catch {
        lastRoundTripMs = null
      }
    }, 10000)
    return () => clearInterval(interval)
  }, [clientDeviceId])

  // Wechselt das Spiel, ist eine offene Korrektur erledigt.
  const gameId = game?.id
  useEffect(() => {
    setCorrecting(false)
  }, [gameId])

  const pendingPlayerIds = new Set(queue.filter((t) => game && t.gameId === game.id && !t.rejection).map((t) => t.playerId))

  let screen: React.ReactNode
  if (game === undefined) {
    screen = (
      <div className="t-hint" style={{ margin: 'auto' }}>
        Lädt…
      </div>
    )
  } else if (game === null) {
    // Paket 5: nach „Vorrunde beenden“ das freigegebene K.O.-Spiel bzw. „Nächste Runde wird vorbereitet“.
    screen = (
      <KoBoardScreen
        eventId={eventId}
        clientDeviceId={clientDeviceId}
        boardId={boardId}
        boardNumber={boardNumber}
        branding={branding}
        locked={serverActionsLocked}
        onStarted={(started) => setGame(started)}
        onChangeBoard={onChangeBoard ? () => onChangeBoard(boardNumber) : undefined}
        fallback={
          <NewGameScreen
            eventId={eventId}
            boardId={boardId}
            boardNumber={boardNumber}
            branding={branding}
            locked={serverActionsLocked}
            onStarted={(started) => setGame(started)}
            onChangeBoard={onChangeBoard ? () => onChangeBoard(boardNumber) : undefined}
          />
        }
      />
    )
  } else if (correcting) {
    screen = (
      <CorrectionScreen
        game={game}
        eventId={eventId}
        branding={branding}
        onEdit={async (playerId, roundIndex, score) => setGame(forTablet(await api.editTabletTurn(eventId, clientDeviceId, playerId, roundIndex, score)))}
        onDone={() => setCorrecting(false)}
      />
    )
  } else if (game.status === 'Finished') {
    screen = (
      <CeremonyScreen
        game={game}
        eventId={eventId}
        branding={branding}
        locked={serverActionsLocked}
        queuedCount={queue.length}
        onCorrect={() => setCorrecting(true)}
        onClose={async () => {
          await api.closeTabletGame(eventId, clientDeviceId)
          setGame(null)
        }}
      />
    )
  } else {
    screen = (
      <GameScreen
        game={game}
        eventId={eventId}
        branding={branding}
        boardNumber={boardNumber}
        pendingPlayerIds={pendingPlayerIds}
        correctionsLocked={serverActionsLocked}
        onSubmit={submitTurn}
        onCorrect={() => setCorrecting(true)}
        onAbort={async () => {
          await api.cancelTabletGame(eventId, clientDeviceId)
          setGame(null)
        }}
      />
    )
  }

  return (
    <TabletFrame>
      <div className="t-stripe" />
      <Ticker eventId={eventId} />
      <StatusBadge connectionState={connectionState} offline={offline} queue={queue} />
      {queue[0]?.rejection && <RejectedTurnBanner turn={queue[0]} onRetry={retryRejected} onDiscard={discardRejected} />}
      {screen}
      {/* P2-17/P2-20: Highscore-Clip oben (Streifen + 831 px), auch über der Siegerehrung beim Siegwurf. */}
      <ClipOverlay game={game} eventId={eventId} branding={branding} height={839} />
    </TabletFrame>
  )
}

/**
 * Ein beendetes Spiel (P2-14) gehört nicht mehr aufs Tablet – dann kommt
 * „Neues Spiel“. Ein fertig gespieltes, aber noch nicht beendetes Spiel
 * zeigt die Siegerehrung.
 */
function forTablet(game: Game | null): Game | null {
  return game && game.closedAt ? null : game
}
