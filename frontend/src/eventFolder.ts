/**
 * P1-05/06 (E-12): Event-Ordner (z. B. G:\Meine Ablage\LPD Events) direkt aus
 * der Turnierleitung – Chrome/Edge am Laptop (localhost). Der Ordner wird
 * einmal gewählt und in IndexedDB gemerkt; Chrome fragt ggf. pro Sitzung
 * einmal nach der Erlaubnis („Bei jedem Besuch erlauben“ macht das dauerhaft).
 * Die Software im Container sieht den Ordner nie – Docker bleibt unberührt.
 */

/** Was am Anfang jeder Event-Datei steht (manifest.json, siehe PackageEndpoints.cs). */
export interface PackageManifest {
  format: string
  formatVersion: number
  eventId: string
  name: string
  customerName: string
  eventDate: string
  location: string
  exportedAt: string
  playerCount: number
  hasWelcomeVideo: boolean
  hasLogo: boolean
  /** P1-07: Ergebnis-Datei mit allen Spielständen. */
  withResults?: boolean
  gameCount?: number
}

export interface FolderPackage {
  fileName: string
  size: number
  manifest: PackageManifest
  handle: FileSystemFileHandle
}

// Teile der File System Access API, die die TypeScript-Bibliothek nicht kennt.
type PermissionMode = { mode: 'read' | 'readwrite' }
interface PermissionHandle {
  queryPermission(d: PermissionMode): Promise<PermissionState>
  requestPermission(d: PermissionMode): Promise<PermissionState>
}
interface DirectoryIterable {
  values(): AsyncIterable<FileSystemHandle>
}
declare global {
  interface Window {
    showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>
  }
}

export const PACKAGE_EXTENSION = '.lpdevent'

/** Ordnerzugriff gibt es nur in Chrome/Edge in sicherer Umgebung (localhost). */
export function folderSupported(): boolean {
  return typeof window.showDirectoryPicker === 'function' && window.isSecureContext
}

// ---- Ordner merken (IndexedDB) ----
const DB_NAME = 'lpd-turnierleitung'
const STORE = 'handles'
const KEY = 'eventFolder'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function loadFolder(): Promise<FileSystemDirectoryHandle | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(KEY)
    req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle | undefined) ?? null)
    req.onerror = () => reject(req.error)
  })
}

async function saveFolder(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(handle, KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/** Ordner wählen (nur nach Klick). Abbrechen im Dialog → null. */
export async function chooseFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const handle = await window.showDirectoryPicker!({ id: 'lpd-events', mode: 'readwrite' })
    await saveFolder(handle)
    return handle
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
}

/** Erlaubnis prüfen; mit `ask` (nur nach Klick) bei Bedarf nachfragen. */
export async function hasPermission(handle: FileSystemDirectoryHandle, ask: boolean): Promise<boolean> {
  const h = handle as unknown as PermissionHandle
  const mode: PermissionMode = { mode: 'readwrite' }
  if ((await h.queryPermission(mode)) === 'granted') return true
  if (!ask) return false
  return (await h.requestPermission(mode)) === 'granted'
}

// ---- Event-Dateien lesen ----

/**
 * Liest das Manifest aus dem Dateianfang: erster ZIP-Eintrag, unkomprimiert
 * (der Server schreibt es so). Nur die ersten 64 KB werden gelesen – auch
 * bei Dateien mit großem Welcome-Video geht das sofort.
 */
export async function readManifest(file: Blob): Promise<PackageManifest | null> {
  const head = new DataView(await file.slice(0, 65536).arrayBuffer())
  if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) return null
  const method = head.getUint16(8, true)
  const size = head.getUint32(18, true)
  const nameLen = head.getUint16(26, true)
  const extraLen = head.getUint16(28, true)
  const name = new TextDecoder().decode(new Uint8Array(head.buffer, 30, nameLen))
  const start = 30 + nameLen + extraLen
  if (name !== 'manifest.json' || size === 0 || start + size > head.byteLength) return null
  let bytes: Blob = new Blob([new Uint8Array(head.buffer, start, size)])
  if (method === 8) bytes = await new Response(bytes.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()
  else if (method !== 0) return null
  try {
    const manifest = JSON.parse(await bytes.text()) as PackageManifest
    return manifest.format === 'lpd-event' ? manifest : null
  } catch {
    return null
  }
}

/** Alle Event-Dateien im Ordner (unlesbare werden übersprungen). */
export async function listPackages(folder: FileSystemDirectoryHandle): Promise<FolderPackage[]> {
  const result: FolderPackage[] = []
  for await (const entry of (folder as unknown as DirectoryIterable).values()) {
    if (entry.kind !== 'file' || !entry.name.toLowerCase().endsWith(PACKAGE_EXTENSION)) continue
    try {
      const handle = entry as FileSystemFileHandle
      const file = await handle.getFile()
      const manifest = await readManifest(file)
      if (manifest) result.push({ fileName: entry.name, size: file.size, manifest, handle })
    } catch {
      // z. B. Datei wird gerade von Drive geschrieben – beim nächsten Aktualisieren wieder versuchen.
    }
  }
  return result.sort((a, b) => b.manifest.eventDate.localeCompare(a.manifest.eventDate) || a.manifest.name.localeCompare(b.manifest.name))
}

/** Antwort des Servers (Event-Datei) direkt in den Ordner schreiben, ohne sie ganz in den Speicher zu laden. */
export async function writePackage(folder: FileSystemDirectoryHandle, fileName: string, response: Response): Promise<void> {
  const handle = await folder.getFileHandle(fileName, { create: true })
  const writable = await handle.createWritable()
  if (!response.body) {
    await writable.write(await response.blob())
    await writable.close()
    return
  }
  await response.body.pipeTo(writable)
}

/** Zeitpunkte vom Server sind UTC; ältere Felder kommen ohne Zeitzone. */
export function parseUtc(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`)
}

export function formatStand(value: string | null | undefined): string {
  if (!value) return '–'
  const d = parseUtc(value)
  return `${d.toLocaleDateString('de-DE')}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`
}

export function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${Math.round(bytes / (1024 * 1024))} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
