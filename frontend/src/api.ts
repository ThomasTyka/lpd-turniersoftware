// The backend now serves the built frontend itself (see Program.cs) - same
// origin, same port - so the API lives at that same origin by default.
// VITE_API_BASE_URL remains available to override this for the separate
// Vite dev server workflow, where frontend and backend run on different
// ports. Falling back to "http://localhost:8080" here would silently break
// every API call on any device other than the machine running the
// dev server, since "localhost" always means the device itself.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? window.location.origin

const TOKEN_STORAGE_KEY = 'lpd_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

function setToken(token: string) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export class UnauthorizedError extends Error {}

export type EventStatus = 'Draft' | 'Active' | 'Archived'

export interface EventSummary {
  id: string
  name: string
  customerName: string
  eventDate: string
  location: string
  status: EventStatus
  plannedBoardCount: number | null
  primaryColor: string | null
  secondaryColor: string | null
  logoPath: string | null
  /** E-46: hochgeladenes Welcome-Video (null = keins). */
  welcomeVideoPath?: string | null
  /** Notiz fürs Team (P1-20). */
  note: string | null
  /** P1-05/06: Stand der Event-Datei (Export bzw. geladene Datei), UTC. */
  packageStand?: string | null
}

export interface EventBranding {
  name: string
  primaryColor: string | null
  secondaryColor: string | null
  hasLogo: boolean
  logoVersion: string | null
  /** E-50: Darstellung des Logos als JSON (siehe logoAnalysis.ts). */
  logoStyle?: string | null
}

export interface Player {
  id: string
  firstName: string
  lastName: string
  nickname: string | null
  displayName: string
}

export interface Board {
  id: string
  number: number
  name: string | null
  locationDescription: string | null
  status: number
}

export type DeviceType = 'Tablet' | 'Monitor'

export interface DevicePairing {
  clientDeviceId: string
  eventId: string
  type: DeviceType
  boardId: string
  pairedAt: string
  expiresAt: string | null
}

export interface PairingBoard {
  id: string
  number: number
  name: string | null
}

export interface PairingPlayer {
  id: string
  displayName: string
}

export interface PairingRoster {
  players: PairingPlayer[]
  tournamentId: string | null
  qualificationSettings: GameSettings | null
}

export interface DeviceStatus {
  clientDeviceId: string
  type: DeviceType
  boardId: string
  boardName: string
  pairedAt: string
  expiresAt: string | null
  isOnline: boolean
}

export interface UnassignedDevice {
  clientDeviceId: string
  type: DeviceType
  shortCode: string
  lastSeenAt: string
}

/** P1-32: Tablet an einem Board in der Geräteübersicht. */
export interface TabletOverview {
  clientDeviceId: string
  isOnline: boolean
  latencyMs: number | null
  /** „gut“ oder „schwach“; null, solange das Tablet offline ist. */
  quality: 'gut' | 'schwach' | null
  disconnectCount: number
  disconnectsRecent: number
  lastDisconnectAt: string | null
  offlineSince: string | null
}

export interface BoardDeviceOverview {
  boardId: string
  boardNumber: number
  boardName: string
  tablet: TabletOverview | null
}

export interface DeviceLogEntry {
  id: string
  boardId: string
  boardNumber: number | null
  boardName: string
  type: DeviceType
  disconnectedAt: string
  reconnectedAt: string | null
  durationSeconds: number | null
}

export interface LeaderboardEntry {
  playerId: string
  playerName: string
  gamesPlayed: number
  gamesCounted: number
  score: number
  /** Every finished game's total, sorted descending - the same order the counted best-of-N were taken from. */
  gameScores: number[]
}

export type LeinwandScene = 'scores' | 'leaderboard'

export interface LeinwandSettings {
  activeScenes: LeinwandScene[]
  intervalSeconds: number
  pinnedScene: LeinwandScene | null
  /** Leinwand-Startwerte (P1-21, P4-40), angewendet von der Leinwand (Paket 4). */
  output?: 'TV' | 'Beamer'
  scrollSeconds?: number
  scrollStepRows?: number
  paused?: boolean
  /** „Leinwand zeigt“ (P4-31, P5-11): genau eine Ansicht. */
  view?: LeinwandView
}

/** Ansichten der Leinwand; Paket 5 ergänzt Turnierbaum, Spiele, Siegersheet (P5-11). */
export type LeinwandView = 'welcome' | 'leaderboard' | 'bracket' | 'games' | 'ceremony'

/** Tempo der Rangliste (P4-03). */
export const LEINWAND_MIN_SECONDS = 2
export const LEINWAND_MAX_SECONDS = 15

/** Daten für Welcome (P4-31) und die Finallinie der Rangliste. */
export interface LeinwandInfo {
  eventName: string
  eventDate: string
  location: string
  hasLogo: boolean
  logoVersion: string | null
  logoStyle: string | null
  /** E-46: Kennung des hochgeladenen Welcome-Videos (null = Ersatzanzeige). */
  welcomeVideoVersion: string | null
  mode: 'Highscore' | 'X01' | null
  rounds: number | null
  bestOf: number | null
  finalPlaces: number
  finalHasStarted: boolean
}

export interface LeinwandStartValues {
  output: 'TV' | 'Beamer'
  scrollSeconds: number
  scrollStepRows: number
  /** Leinwand-Steuerung „Pause“ (P3-02); weglassen = unverändert. */
  paused?: boolean
}

/** P3-12: laufende Durchsage. `text` kann {countdown} enthalten (Zielzeit targetAt). */
export interface Announcement {
  id: string
  text: string
  /** Wie oft sie durchläuft; null = stehen lassen bis „Beenden“. */
  repeat: number | null
  targetAt: string | null
  startedAt: string
}

/** P3-10: Technik-Meldung, z. B. „Turnierleitung bitte zu Board 4“. */
export interface TechnicalMessage {
  id: string
  boardNumber: number
  text: string
  since: string
}

export interface Ticker {
  eventName: string
  announcement: Announcement | null
  technical: TechnicalMessage[]
}

export interface DashboardInfo {
  players: number
  boards: number
  gamesRunning: number
  gamesFinished: number
  firstGameStartedAt: string | null
  technical: TechnicalMessage[]
}

export interface GameSettings {
  mode: 'Highscore' | 'X01'
  startScore: number | null
  rounds: number | null
}

export interface Tournament {
  id: string
  qualificationSettings: GameSettings
  finalSettings: GameSettings
  status: string
  qualificationBestOf: number | null
  /** P1-21: Finalplätze (bis Finalstart), Haltezeit Siegerehrung in s, Sound. */
  finalPlaces: number
  ceremonyHoldSeconds: number
  soundEnabled: boolean
}

export interface TournamentOverview {
  activeGamesCount: number
  currentRoundWinners: { playerId: string; playerName: string }[] | null
}

export interface GameEntry {
  playerId: string
  playerName: string
  roundScores: number[]
  total: number
  remaining: number | null
  /** Aufnahmen (0-basiert), die nachträglich korrigiert wurden – Markierung „geändert“ (P2-09). */
  editedRounds: number[]
  /** Shootout-Aufnahmen (P5-09) – zählen nicht zur Summe. */
  shootoutScores: number[]
}

export type GameStatus = 'InProgress' | 'Finished'

export interface Game {
  id: string
  tournamentId: string
  boardId: string
  mode: 'Highscore' | 'X01'
  rounds: number | null
  startScore: number | null
  status: GameStatus
  currentTurnPlayerId: string | null
  entries: GameEntry[]
  /** Paket 5: K.O.-Spiel, zu dem dieser Satz gehört (null in der Vorrunde). */
  koGameId: string | null
  legNumber: number
  /** Teilnehmer des laufenden Shootouts (P5-09), sonst leer. */
  shootoutPlayerIds: string[]
  /** Nummer des laufenden Shootouts, 0 = keins. */
  shootoutNumber: number
  ko: GameKoInfo | null
  /** Letzter Wurf gespielt (Siegerehrung am Tablet). */
  finishedAt: string | null
  /** „Spiel beenden“ bzw. automatisch beendet (P2-14, E-06) – erst dann zählt es in der Rangliste. */
  closedAt: string | null
  autoClosed: boolean
}

export interface PlayingPlayer {
  playerId: string
  boardId: string
  boardNumber: number
}

export interface AutoClosedNotice {
  gameId: string
  boardId: string
  boardNumber: number
  closedAt: string
}

export interface KoLegWin {
  playerId: string
  wins: number
}

/** K.O.-Angaben eines Satzes (Tablet, Leinwand): Runde, Spiel, Satz, Satzstand. */
export interface GameKoInfo {
  koGameId: string
  roundName: string
  gameLabel: string | null
  isFinal: boolean
  bestOf: number
  legNumber: number
  legWins: KoLegWin[]
  advance: number
  result: string[]
}

export interface KoSlot {
  index: number
  playerId: string | null
  name: string | null
  seedRank: number | null
  /** z. B. „Sieger Spiel 3“ oder „2. Spiel 1“, solange der Platz offen ist. */
  placeholder: string | null
  /** „getauscht“ / „ersetzt“ (P5-04). */
  mark: string | null
}

export interface KoGame {
  id: string
  round: number
  position: number
  label: string
  isThirdPlace: boolean
  heat: number
  boardId: string | null
  boardNumber: number | null
  released: boolean
  started: boolean
  decided: boolean
  showOnLeinwand: boolean
  bestOf: number
  advance: number
  slots: KoSlot[]
  /** Endstand in Platzreihenfolge (leer, solange nicht entschieden). */
  result: string[]
  legWins: KoLegWin[]
  /** Laufender bzw. letzter Satz (nur mit ?legs=true). */
  currentLeg: Game | null
  changedAt: string | null
}

export interface KoHeat {
  heat: number
  released: boolean
  ready: boolean
  games: number
}

export interface KoRound {
  number: number
  name: string
  autoName: string
  customName: string | null
  gameCount: number
  advancePerGame: number
  bestOf: number
  rounds: number
  players: number
  heats: KoHeat[]
  games: KoGame[]
  locked: boolean
}

export interface KoState {
  tournamentId: string
  finalStarted: boolean
  configured: boolean
  finalPlaces: number
  defaultRounds: number
  boardCount: number
  rounds: KoRound[]
}

export interface KoSubstitute {
  playerId: string
  name: string
  rank: number | null
  score: number | null
  suggested: boolean
}

export interface KoAssignment {
  finalStarted: boolean
  game: {
    koGameId: string
    roundName: string
    gameLabel: string | null
    isFinal: boolean
    bestOf: number
    legNumber: number
    legWins: KoLegWin[]
    advance: number
    players: PairingPlayer[]
    changedAt: string | null
  } | null
}

/** Paket 6: Daten für das Kunden-PDF „Ihr Abend“ (P6-10 bis P6-14). */
export interface ReportHighlight {
  playerName: string
  score: number
  count: number
  at: string
}

export interface ReportPlayerGames {
  playerId: string
  name: string
  lastName: string
  firstName: string
  rank: number
  games: { score: number; counted: boolean }[]
}

export interface Report {
  eventName: string
  customerName: string
  eventDate: string
  location: string
  hasLogo: boolean
  logoVersion: string | null
  logoStyle: string | null
  mode: string
  rounds: number | null
  bestOf: number | null
  finalPlaces: number
  participants: number
  games: number
  throws: number
  oneEighties: number
  averageGame: number
  boards: number
  firstGameAt: string | null
  lastGameAt: string | null
  highestGame: ReportHighlight | null
  highestThrow: ReportHighlight | null
  oneEightyList: { playerName: string; boardNumber: number; at: string }[]
  ranking: { rank: number; name: string; total: number; best: number[]; games: number }[]
  allGames: ReportPlayerGames[]
  ko: KoState
  koLegs: { koGameId: string; legNumber: number; scores: { playerId: string; total: number; shootout: number[] }[] }[]
  qualificationThrows: number
}

/** P2-22: Rekorde des Events (Startseite). */
export interface Records {
  highestThrow: { playerName: string; score: number } | null
  highestGame: { playerName: string; score: number } | null
  oneEighties: number
}

export interface TeamPlayer {
  playerId: string
  playerName: string
}

export interface Team {
  id: string
  name: string
  players: TeamPlayer[]
}

export interface TeamLeaderboardEntry {
  teamId: string
  teamName: string
  gamesPlayed: number
  gamesCounted: number
  score: number
}

export interface EventDetail extends EventSummary {
  players: Player[]
  boards: Board[]
  tournaments: Tournament[]
  teams?: Team[]
}

/** P1-22: eine bereits zugeordnete Zeile aus der Import-Datei. */
export interface ImportPlayerRow {
  line: number
  firstName: string
  lastName: string
  nickname: string
  team: string
}

export interface ImportPlayersResult {
  totalRows: number
  created: number
  skipped: number
  skippedRows: { line: number; name: string; reason: string }[]
  teamsCreated: number
  playersInEvent: number
  teamsInEvent: number
}

/** P1-08: Backup-Stand (GET /api/backup). */
export interface BackupStatus {
  lastSnapshotAt: string | null
  stickOk: boolean
  message: string | null
  drive: string | null
  computer: string | null
  lastCopyAt: string | null
  available: { computer: string; file: string; at: string; size: number }[]
  restore: { state: 'idle' | 'waiting' | 'done' | 'error'; at: string | null; message: string | null }
}

/** P1-06: Das Event aus der Datei gibt es auf diesem Laptop schon. */
export class PackageConflictError extends Error {
  eventId: string
  eventName: string
  existingStand: string | null
  fileStand: string
  gameCount: number
  /** P1-07: Ergebnis-Datei – bringt fileGameCount Spiele mit. */
  fileWithResults: boolean
  fileGameCount: number
  constructor(body: {
    eventId: string
    name: string
    existingStand: string | null
    fileStand: string
    gameCount: number
    fileWithResults?: boolean
    fileGameCount?: number
  }) {
    super(`„${body.name}“ ist schon auf diesem Laptop.`)
    this.eventId = body.eventId
    this.eventName = body.name
    this.existingStand = body.existingStand
    this.fileStand = body.fileStand
    this.gameCount = body.gameCount
    this.fileWithResults = body.fileWithResults ?? false
    this.fileGameCount = body.fileGameCount ?? 0
  }
}

/** P1-04: Aktivieren abgelehnt, weil schon ein anderes Event aktiv ist. */
export class ActiveEventConflictError extends Error {
  activeEventId: string
  activeEventName: string
  constructor(activeEventId: string, activeEventName: string) {
    super(`„${activeEventName}“ ist gerade aktiv.`)
    this.activeEventId = activeEventId
    this.activeEventName = activeEventName
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  })
  if (response.status === 401) {
    clearToken()
    throw new UnauthorizedError('Nicht angemeldet')
  }
  if (!response.ok) {
    const message = await response.json().catch(() => `API returned ${response.status}`)
    throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
  }
  return response.json() as Promise<T>
}

async function requestForm<T>(path: string, formData: FormData): Promise<T> {
  const token = getToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  if (response.status === 401) {
    clearToken()
    throw new UnauthorizedError('Nicht angemeldet')
  }
  if (!response.ok) {
    const message = await response.json().catch(() => `API returned ${response.status}`)
    throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
  }
  return response.json() as Promise<T>
}

export const api = {
  login: async (username: string, password: string) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    if (!response.ok) {
      throw new Error(response.status === 401 ? 'Benutzername oder Passwort falsch' : `API returned ${response.status}`)
    }
    const { token } = (await response.json()) as { token: string }
    setToken(token)
  },
  logout: clearToken,
  listEvents: () => request<EventSummary[]>('/api/events'),
  getEvent: (id: string) => request<EventDetail>(`/api/events/${id}`),
  createEvent: (body: { name: string; customerName: string; eventDate: string; location: string; plannedBoardCount?: number; note?: string }) =>
    request<EventSummary>('/api/events', { method: 'POST', body: JSON.stringify(body) }),
  updateEvent: (eventId: string, body: { name: string; customerName: string; eventDate: string; location: string; note: string | null }) =>
    request<EventSummary>(`/api/events/${eventId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteEvent: (eventId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  addPlayer: (eventId: string, body: { firstName: string; lastName: string; nickname?: string }) =>
    request<Player>(`/api/events/${eventId}/players`, { method: 'POST', body: JSON.stringify(body) }),
  updatePlayer: (eventId: string, playerId: string, body: { firstName: string; lastName: string; nickname?: string }) =>
    request<Player>(`/api/events/${eventId}/players/${playerId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deletePlayer: (eventId: string, playerId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/players/${playerId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  addBoard: (eventId: string, body: { number: number; locationDescription?: string; name?: string }) =>
    request<Board>(`/api/events/${eventId}/boards`, { method: 'POST', body: JSON.stringify(body) }),
  renameBoard: (eventId: string, boardId: string, name: string | null) =>
    request<Board>(`/api/events/${eventId}/boards/${boardId}`, { method: 'PUT', body: JSON.stringify({ name }) }),
  shuffleBoardNames: (eventId: string) =>
    request<Board[]>(`/api/events/${eventId}/boards/shuffle-names`, { method: 'POST' }),
  deleteBoard: (eventId: string, boardId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/boards/${boardId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  setPlannedBoardCount: (eventId: string, plannedBoardCount: number | null) =>
    request<EventSummary>(`/api/events/${eventId}/planned-board-count`, {
      method: 'PUT',
      body: JSON.stringify({ plannedBoardCount }),
    }),
  setBranding: (eventId: string, primaryColor: string | null, secondaryColor: string | null) =>
    request<EventSummary>(`/api/events/${eventId}/branding`, {
      method: 'PUT',
      body: JSON.stringify({ primaryColor, secondaryColor }),
    }),
  uploadLogo: (eventId: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return requestForm<EventSummary>(`/api/events/${eventId}/logo`, formData)
  },
  /** E-50: aufbereitete Fassung (PNG) und Darstellung speichern. */
  uploadLogoDisplay: (eventId: string, png: Blob, style: string) => {
    const formData = new FormData()
    formData.append('file', png, 'logo.png')
    formData.append('style', style)
    return requestForm<EventSummary>(`/api/events/${eventId}/logo/display`, formData)
  },
  /** E-46: Welcome-Video hochladen (MP4, mit Fortschritt). */
  uploadWelcomeVideo: (eventId: string, file: File, onProgress: (share: number) => void) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('PUT', `${API_BASE_URL}/api/events/${eventId}/welcome-video`)
      const token = getToken()
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.setRequestHeader('Content-Type', 'video/mp4')
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve()
        else {
          let message = `Hochladen fehlgeschlagen (${xhr.status})`
          try {
            const parsed = JSON.parse(xhr.responseText)
            if (typeof parsed === 'string') message = parsed
          } catch {
            /* Text bleibt */
          }
          reject(new Error(message))
        }
      }
      xhr.onerror = () => reject(new Error('Keine Verbindung zum Laptop.'))
      xhr.send(file)
    }),
  deleteWelcomeVideo: (eventId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/welcome-video`, { method: 'DELETE', headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {} }),
  welcomeVideoUrl: (eventId: string, version?: string | null) =>
    `${API_BASE_URL}/api/events/${eventId}/welcome-video${version ? `?v=${encodeURIComponent(version)}` : ''}`,
  setLogoStyle: (eventId: string, style: string) =>
    request<EventSummary>(`/api/events/${eventId}/logo/style`, { method: 'PUT', body: JSON.stringify({ style }) }),
  originalLogoUrl: (eventId: string, version?: string | null) =>
    `${API_BASE_URL}/api/events/${eventId}/logo?original=true${version ? `&v=${encodeURIComponent(version)}` : ''}`,
  /** P1-22: zugeordnete Zeilen importieren; Antwort mit Zusammenfassung und Gründen. */
  importPlayerRows: (eventId: string, rows: ImportPlayerRow[]) =>
    request<ImportPlayersResult>(`/api/events/${eventId}/players/import-rows`, {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),
  exportPlayersCsv: async (eventId: string, eventName: string) => {
    const token = getToken()
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/players/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `spieler-${eventName}.csv`
    a.click()
    URL.revokeObjectURL(url)
  },
  logoUrl: (eventId: string, version?: string | null) =>
    version ? `${API_BASE_URL}/api/events/${eventId}/logo?v=${encodeURIComponent(version)}` : `${API_BASE_URL}/api/events/${eventId}/logo`,
  /** P1-05: Event-Datei erzeugen; die Antwort wird direkt in den Event-Ordner geschrieben. */
  exportPackage: async (eventId: string, results = false) => {
    const token = getToken()
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/package${results ? '?results=true' : ''}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (response.status === 401) {
      clearToken()
      throw new UnauthorizedError('Nicht angemeldet')
    }
    if (!response.ok) throw new Error(`Export fehlgeschlagen (${response.status})`)
    return response
  },
  /** P1-06: Event-Datei laden. Gibt es das Event schon, ohne overwrite → PackageConflictError. */
  importPackage: async (file: Blob, overwrite: boolean) => {
    const token = getToken()
    const response = await fetch(`${API_BASE_URL}/api/events/package${overwrite ? '?overwrite=true' : ''}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: file,
    })
    if (response.status === 401) {
      clearToken()
      throw new UnauthorizedError('Nicht angemeldet')
    }
    if (response.status === 409) throw new PackageConflictError(await response.json())
    if (!response.ok) {
      const message = await response.json().catch(() => null)
      throw new Error(typeof message === 'string' ? message : `Laden fehlgeschlagen (${response.status})`)
    }
    return (await response.json()) as { eventId: string; name: string; stand: string | null; replaced: boolean }
  },
  getBackupStatus: () => request<BackupStatus>('/api/backup'),
  restoreBackup: async (computer: string, file: string) => {
    const token = getToken()
    const response = await fetch(`${API_BASE_URL}/api/backup/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ computer, file }),
    })
    if (!response.ok) {
      const message = await response.json().catch(() => null)
      throw new Error(typeof message === 'string' ? message : `Backup laden fehlgeschlagen (${response.status})`)
    }
  },
  getCurrentEventId: async () => {
    const response = await fetch(`${API_BASE_URL}/api/events/current`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return ((await response.json()) as { id: string }).id
  },
  getBranding: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/branding`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as EventBranding
  },
  /**
   * P1-04: Ist schon ein anderes Event aktiv, lehnt der Server das Aktivieren
   * ohne `confirmSwitch` ab (→ ActiveEventConflictError mit dem Namen).
   */
  setEventStatus: async (eventId: string, status: string, confirmSwitch = false) => {
    const token = getToken()
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ status, confirmSwitch }),
    })
    if (response.status === 401) {
      clearToken()
      throw new UnauthorizedError('Nicht angemeldet')
    }
    if (response.status === 409) {
      const body = (await response.json()) as { activeEventId: string; activeEventName: string }
      throw new ActiveEventConflictError(body.activeEventId, body.activeEventName)
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as EventSummary
  },
  createTournament: (
    eventId: string,
    body: {
      qualificationMode: 'Highscore' | 'X01'
      qualificationStartScore?: number
      qualificationRounds?: number
      finalMode: 'Highscore' | 'X01'
      finalStartScore?: number
      finalRounds?: number
      qualificationBestOf?: number
    },
  ) => request<Tournament>(`/api/events/${eventId}/tournaments`, { method: 'POST', body: JSON.stringify(body) }),
  setTournamentStatus: (eventId: string, tournamentId: string, status: string) =>
    request<Tournament>(`/api/events/${eventId}/tournaments/${tournamentId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  deleteTournament: (eventId: string, tournamentId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/tournaments/${tournamentId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  /** P1-21: Finalplätze (nur bis Finalstart), Haltezeit, Sound. */
  setTournamentEventSettings: (eventId: string, tournamentId: string, body: { finalPlaces: number; ceremonyHoldSeconds: number; soundEnabled: boolean }) =>
    request<Tournament>(`/api/events/${eventId}/tournaments/${tournamentId}/event-settings`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  /** P3-10: Laufzeile der Tablets (ohne Anmeldung). */
  getTicker: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/ticker`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as Ticker
  },
  /** P3-12: Durchsage senden ({countdown} im Text braucht targetAt). */
  startAnnouncement: (eventId: string, body: { text: string; repeat: number | null; targetAt: string | null }) =>
    request<Announcement>(`/api/events/${eventId}/announcement`, { method: 'PUT', body: JSON.stringify(body) }),
  endAnnouncement: (eventId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/announcement`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  acknowledgeTechnicalMessage: (eventId: string, id: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/technical-messages/${id}/acknowledge`, {
      method: 'POST',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  /** P3-02: Kopfzeile und Meldungen der Startseite. */
  getDashboard: (eventId: string) => request<DashboardInfo>(`/api/events/${eventId}/dashboard`),
  /** P1-21: Leinwand-Startwerte (Ausgabe, Tempo, Schrittweite). */
  setLeinwandStartValues: (eventId: string, body: LeinwandStartValues) =>
    request<LeinwandSettings>(`/api/events/${eventId}/leinwand-startwerte`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  setQualificationBestOf: (eventId: string, tournamentId: string, qualificationBestOf: number | null) =>
    request<Tournament>(`/api/events/${eventId}/tournaments/${tournamentId}/qualification-best-of`, {
      method: 'PUT',
      body: JSON.stringify({ qualificationBestOf }),
    }),
  getTournamentOverview: (eventId: string, tournamentId: string) =>
    request<TournamentOverview>(`/api/events/${eventId}/tournaments/${tournamentId}/overview`),
  updateQualificationSettings: (
    eventId: string,
    tournamentId: string,
    body: { mode: 'Highscore' | 'X01'; startScore?: number; rounds?: number },
  ) =>
    request<Tournament>(`/api/events/${eventId}/tournaments/${tournamentId}/qualification-settings`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  updateFinalSettings: (
    eventId: string,
    tournamentId: string,
    body: { mode: 'Highscore' | 'X01'; startScore?: number; rounds?: number },
  ) =>
    request<Tournament>(`/api/events/${eventId}/tournaments/${tournamentId}/final-settings`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  getLeaderboard: (eventId: string, tournamentId: string, bestOf?: number) =>
    request<LeaderboardEntry[]>(
      `/api/events/${eventId}/tournaments/${tournamentId}/leaderboard${bestOf ? `?bestOf=${bestOf}` : ''}`,
    ),
  getLeinwandSettings: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/leinwand-settings`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as LeinwandSettings
  },
  updateLeinwandSettings: (eventId: string, settings: LeinwandSettings) =>
    request<LeinwandSettings>(`/api/events/${eventId}/leinwand-settings`, {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  /** P4-31/P5-11: was die Leinwand zeigt. */
  setLeinwandView: (eventId: string, view: LeinwandView) =>
    request<LeinwandSettings>(`/api/events/${eventId}/leinwand-view`, {
      method: 'PUT',
      body: JSON.stringify({ view }),
    }),
  getLeinwandInfo: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/leinwand-info`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as LeinwandInfo
  },
  getLeinwandLeaderboard: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/leinwand-leaderboard`)
    // No Running qualification tournament reads the same as "nothing to
    // rank yet" ([]), not as "still loading" (null) - returning null here
    // left LeaderboardScene stuck on "Lädt…" forever instead of showing
    // "Keine laufende Vorrunde.", since its initial state is also null.
    if (response.status === 404) return []
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as LeaderboardEntry[]
  },
  getTeamLeaderboard: (eventId: string, tournamentId: string, bestOf?: number) =>
    request<TeamLeaderboardEntry[]>(
      `/api/events/${eventId}/tournaments/${tournamentId}/team-leaderboard${bestOf ? `?bestOf=${bestOf}` : ''}`,
    ),
  getTeams: (eventId: string) => request<Team[]>(`/api/events/${eventId}/teams`),
  createTeam: (eventId: string, name: string, playerIds: string[]) =>
    request<Team>(`/api/events/${eventId}/teams`, { method: 'POST', body: JSON.stringify({ name, playerIds }) }),
  renameTeam: (eventId: string, teamId: string, name: string) =>
    request<Team>(`/api/events/${eventId}/teams/${teamId}`, { method: 'PUT', body: JSON.stringify({ name }) }),
  addTeamPlayer: (eventId: string, teamId: string, playerId: string) =>
    request<Team>(`/api/events/${eventId}/teams/${teamId}/players`, { method: 'POST', body: JSON.stringify({ playerId }) }),
  removeTeamPlayer: (eventId: string, teamId: string, playerId: string) =>
    request<Team>(`/api/events/${eventId}/teams/${teamId}/players/${playerId}`, { method: 'DELETE' }),
  deleteTeam: (eventId: string, teamId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/teams/${teamId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  createGame: (tournamentId: string, boardId: string, playerIds: string[]) =>
    request<Game>(`/api/tournaments/${tournamentId}/games`, { method: 'POST', body: JSON.stringify({ boardId, playerIds }) }),
  getGame: (tournamentId: string, gameId: string) => request<Game>(`/api/tournaments/${tournamentId}/games/${gameId}`),
  deleteGame: (tournamentId: string, gameId: string) =>
    fetch(`${API_BASE_URL}/api/tournaments/${tournamentId}/games/${gameId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  changeGameBoard: (tournamentId: string, gameId: string, boardId: string) =>
    request<Game>(`/api/tournaments/${tournamentId}/games/${gameId}/board`, {
      method: 'PUT',
      body: JSON.stringify({ boardId }),
    }),
  recordTurn: (tournamentId: string, gameId: string, playerId: string, score: number) =>
    request<Game>(`/api/tournaments/${tournamentId}/games/${gameId}/turns`, {
      method: 'POST',
      body: JSON.stringify({ playerId, score }),
    }),
  undoTurn: (tournamentId: string, gameId: string, playerId: string) =>
    request<Game>(`/api/tournaments/${tournamentId}/games/${gameId}/turns/undo`, {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  undoPlayerTurns: (tournamentId: string, gameId: string, playerId: string) =>
    request<Game>(`/api/tournaments/${tournamentId}/games/${gameId}/turns/undo-player`, {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  resetGameTurns: (tournamentId: string, gameId: string) =>
    request<Game>(`/api/tournaments/${tournamentId}/games/${gameId}/turns/reset`, { method: 'POST' }),
  /** P2-22: aktuelle Rekorde des Events. */
  getRecords: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/records`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as Records
  },
  /** Paket 6: Kunden-PDF (angemeldet). */
  getReport: (eventId: string) => request<Report>(`/api/events/${eventId}/report`),
  // ---- Paket 5: K.O.-Runden ----
  getKo: async (eventId: string, withLegs = false) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/ko${withLegs ? '?legs=true' : ''}`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as KoState
  },
  setupKo: (eventId: string, body: { finalPlayers: number; gamesRoundOne: number; advancePerGame: number; bestOf: number; rounds: number; thirdPlace: boolean }) =>
    request<KoState>(`/api/events/${eventId}/ko/setup`, { method: 'POST', body: JSON.stringify(body) }),
  resetKo: (eventId: string) => request<KoState>(`/api/events/${eventId}/ko`, { method: 'DELETE' }),
  updateKoRound: (eventId: string, number: number, body: { gameCount: number; advancePerGame: number; bestOf: number; rounds: number; name: string | null }) =>
    request<KoState>(`/api/events/${eventId}/ko/rounds/${number}`, { method: 'PUT', body: JSON.stringify(body) }),
  releaseKo: (eventId: string, number: number, heat: number | null) =>
    request<KoState>(`/api/events/${eventId}/ko/rounds/${number}/release`, { method: 'POST', body: JSON.stringify({ heat }) }),
  planKoGame: (eventId: string, gameId: string, body: { boardId: string | null; heat?: number; showOnLeinwand?: boolean }) =>
    request<KoState>(`/api/events/${eventId}/ko/games/${gameId}`, { method: 'PUT', body: JSON.stringify(body) }),
  swapKoPlayers: (eventId: string, gameId: string, playerId: string, otherGameId: string, otherPlayerId: string) =>
    request<KoState>(`/api/events/${eventId}/ko/games/${gameId}/swap`, { method: 'POST', body: JSON.stringify({ playerId, otherGameId, otherPlayerId }) }),
  getKoSubstitutes: (eventId: string) => request<KoSubstitute[]>(`/api/events/${eventId}/ko/substitutes`),
  replaceKoPlayer: (eventId: string, gameId: string, playerId: string, newPlayerId: string) =>
    request<KoState>(`/api/events/${eventId}/ko/games/${gameId}/replace`, { method: 'POST', body: JSON.stringify({ playerId, newPlayerId }) }),
  /** Tablet: was an diesem Board als Nächstes kommt (P5-07/P5-08). */
  getKoAssignment: async (boardId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/boards/${boardId}/ko-assignment`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as KoAssignment
  },
  startKoGame: async (eventId: string, clientDeviceId: string, koGameId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}/ko-start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ koGameId }),
    })
    if (!response.ok) {
      const message = await response.json().catch(() => `API returned ${response.status}`)
      throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
    }
    return (await response.json()) as Game
  },
  getPairingBoards: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/pairing/boards`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as PairingBoard[]
  },
  getPairingRoster: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/pairing/roster`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as PairingRoster
  },
  getCurrentGameForBoard: async (boardId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/boards/${boardId}/current-game`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as Game
  },
  getBusyPlayers: (eventId: string) => request<string[]>(`/api/events/${eventId}/players/busy`),
  listDevices: (eventId: string) => request<DeviceStatus[]>(`/api/events/${eventId}/devices`),
  getDeviceOverview: (eventId: string) => request<BoardDeviceOverview[]>(`/api/events/${eventId}/devices/overview`),
  getDeviceLog: (eventId: string, boardId?: string) =>
    request<DeviceLogEntry[]>(`/api/events/${eventId}/devices/log${boardId ? `?boardId=${boardId}` : ''}`),
  /**
   * P1-31 / E-39: Tablet wählt sein Board über die Nummer. Wirft
   * BoardClaimRejectedError (Board gibt es nicht / belegt) oder – ohne
   * Verbindung – OfflineError.
   */
  claimBoard: async (eventId: string, clientDeviceId: string, boardNumber: number) => {
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientDeviceId, boardNumber }),
        signal: AbortSignal.timeout(TABLET_REQUEST_TIMEOUT_MS),
      })
    } catch {
      throw new OfflineError('Keine Verbindung zum Laptop.')
    }
    // 403 = E-42: nur mit der App „LPD Turnier“ (Code app_required).
    if (response.status === 404 || response.status === 409 || response.status === 403) {
      const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null
      throw new BoardClaimRejectedError(body?.code ?? 'unknown', body?.message ?? 'Board nicht verfügbar.')
    }
    if (!response.ok) throw new OfflineError(`Server antwortet mit ${response.status}.`)
    return (await response.json()) as DevicePairing
  },
  getUnassignedDevices: (eventId: string) => request<UnassignedDevice[]>(`/api/events/${eventId}/devices/unassigned`),
  announceUnassignedDevice: (eventId: string, clientDeviceId: string, type: DeviceType, shortCode: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/devices/announce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientDeviceId, type, shortCode }),
    }),
  assignDevice: (eventId: string, clientDeviceId: string, boardId: string, type: DeviceType) =>
    request<DevicePairing>(`/api/events/${eventId}/devices/${clientDeviceId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ boardId, type }),
    }),
  removeDevice: (eventId: string, clientDeviceId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}`, {
      method: 'DELETE',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  getDevicePairing: async (eventId: string, clientDeviceId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as DevicePairing
  },
  pairDevice: async (
    eventId: string,
    clientDeviceId: string,
    type: DeviceType,
    boardId: string,
    force = false,
    validForMinutes?: number,
  ) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientDeviceId, type, boardId, force, validForMinutes }),
    })
    if (response.status === 409) {
      const message = await response.json().catch(() => 'Board is already paired.')
      throw new DeviceConflictError(typeof message === 'string' ? message : 'Board is already paired.')
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as DevicePairing
  },
  /**
   * Sendet einen Wurf vom Tablet (E-17). Wirft OfflineError, wenn der Server
   * nicht erreichbar ist oder nicht binnen 5 s antwortet, und
   * TurnRejectedError mit festem Code, wenn der Server den Wurf ablehnt.
   * `duplicate` = der Server kannte die Kennung schon (Wurf war bereits
   * übernommen, nur die Antwort ging verloren).
   */
  submitTabletTurn: async (
    eventId: string,
    clientDeviceId: string,
    turn: { playerId: string; score: number; clientTurnId: string; gameId?: string; roundIndex?: number },
  ): Promise<{ game: Game; duplicate: boolean }> => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), TABLET_REQUEST_TIMEOUT_MS)
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}/turns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(turn),
        signal: controller.signal,
      })
    } catch {
      throw new OfflineError('Server nicht erreichbar')
    } finally {
      clearTimeout(timeout)
    }
    if (response.status >= 500) throw new OfflineError(`Server-Fehler ${response.status}`)
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      const code = typeof body?.code === 'string' ? body.code : 'Unknown'
      const message = typeof body?.message === 'string' ? body.message : typeof body === 'string' ? body : `Fehler ${response.status}`
      throw new TurnRejectedError(code, message)
    }
    const game = (await response.json()) as Game
    return { game, duplicate: response.headers.get('X-Turn-Result') === 'duplicate' }
  },
  undoTabletTurn: async (eventId: string, clientDeviceId: string, playerId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}/turns/undo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId }),
    })
    if (!response.ok) {
      const message = await response.json().catch(() => `API returned ${response.status}`)
      throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
    }
    return (await response.json()) as Game
  },
  editTabletTurn: async (eventId: string, clientDeviceId: string, playerId: string, throwIndex: number, score: number) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}/turns/edit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, throwIndex, score }),
    })
    if (!response.ok) {
      const message = await response.json().catch(() => `API returned ${response.status}`)
      throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
    }
    return (await response.json()) as Game
  },
  /** „Spiel beenden“ am Tablet (P2-14). */
  closeTabletGame: async (eventId: string, clientDeviceId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}/games/close`, { method: 'POST' })
    if (!response.ok) {
      const message = await response.json().catch(() => `API returned ${response.status}`)
      throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
    }
    return (await response.json()) as Game
  },
  /** Wer spielt gerade an welchem Board (P2-06). */
  getPlayingPlayers: async (eventId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/players/playing`)
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as PlayingPlayer[]
  },
  /** Spieler des letzten Spiels am Board, auch eines abgebrochenen (P2-07). */
  getLastPlayers: async (boardId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/boards/${boardId}/last-players`)
    if (response.status === 404) return []
    if (!response.ok) throw new Error(`API returned ${response.status}`)
    return (await response.json()) as PairingPlayer[]
  },
  getAutoClosedNotices: (eventId: string) => request<AutoClosedNotice[]>(`/api/events/${eventId}/notices/auto-closed`),
  acknowledgeAutoClosedNotice: (eventId: string, gameId: string) =>
    fetch(`${API_BASE_URL}/api/events/${eventId}/notices/auto-closed/${gameId}/ack`, {
      method: 'POST',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    }),
  cancelTabletGame: async (eventId: string, clientDeviceId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/devices/${clientDeviceId}/games/cancel`, {
      method: 'POST',
    })
    if (!response.ok) {
      const message = await response.json().catch(() => `API returned ${response.status}`)
      throw new Error(typeof message === 'string' ? message : `API returned ${response.status}`)
    }
  },
  /** P1-17: neueste freigegebene Version im Drive-Ordner „Updates“ suchen. */
  checkUpdate: () => request<UpdateStatus>('/api/admin/update/check', { method: 'POST' }),
  /** P1-17: genau diese freigegebene Version installieren. */
  installUpdate: (version: string) => request<UpdateStatus>('/api/admin/update/install', { method: 'POST', body: JSON.stringify({ version }) }),
  getUpdateStatus: () => request<UpdateStatus>('/api/admin/update/status'),
}

export class DeviceConflictError extends Error {}

const TABLET_REQUEST_TIMEOUT_MS = 5000

/** Server nicht erreichbar (kein Netz, Zeitüberschreitung, Server-Fehler) - der Wurf bleibt in der Warteschlange. */
export class OfflineError extends Error {}

/** Server hat den Wurf mit festem Grund abgelehnt (siehe TabletTurnHandler.cs). */
export class TurnRejectedError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}
/** Tablet bekommt das Board nicht (P1-31, E-39, E-42): Code `board_not_found`, `board_busy`, `no_boards` oder `app_required`. */
export class BoardClaimRejectedError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

export type UpdateState = 'idle' | 'running' | 'success' | 'error'

export interface UpdateStatus {
  state: UpdateState
  message: string | null
  at: string | null
  /** Neueste freigegebene, neuere Version (null = keine bzw. noch nicht gesucht). */
  available: string | null
  /** Laufende Version („entwicklung“ im Büro). */
  installed: string | null
}
