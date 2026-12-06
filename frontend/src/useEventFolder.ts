import { useEffect, useState } from 'react'
import { chooseFolder, folderSupported, hasPermission, loadFolder } from './eventFolder'

/**
 * Event-Ordner der Turnierleitung (P1-05/06, E-12): einmal wählen, danach
 * kennt jede Ansicht ihn. `state` sagt, ob er nutzbar ist.
 */
export function useEventFolder() {
  const supported = folderSupported()
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null)
  const [state, setState] = useState<'loading' | 'unsupported' | 'none' | 'permission' | 'ready'>(supported ? 'loading' : 'unsupported')

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    loadFolder()
      .then(async (h) => {
        if (cancelled) return
        setFolder(h)
        setState(!h ? 'none' : (await hasPermission(h, false)) ? 'ready' : 'permission')
      })
      .catch(() => !cancelled && setState('none'))
    return () => {
      cancelled = true
    }
  }, [supported])

  /** Ordner wählen (Klick). */
  const choose = async () => {
    const h = await chooseFolder()
    if (!h) return null
    setFolder(h)
    setState('ready')
    return h
  }

  /** Zugriff erlauben (Klick) – gibt den Ordner zurück, wenn nutzbar. */
  const ensure = async (): Promise<FileSystemDirectoryHandle | null> => {
    if (!folder) return choose()
    if (await hasPermission(folder, true)) {
      setState('ready')
      return folder
    }
    setState('permission')
    return null
  }

  return { supported, folder, state, choose, ensure }
}
