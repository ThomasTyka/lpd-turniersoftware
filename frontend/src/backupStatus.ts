import { useEffect, useState } from 'react'
import { api, type BackupStatus } from './api'

/** P1-08: Backup-Stand, alle 10 s (beim Laden eines Backups alle 2 s). */
export function useBackupStatus(fast = false): { status: BackupStatus | null; reachable: boolean; refresh: () => void } {
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [reachable, setReachable] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    const check = () =>
      api
        .getBackupStatus()
        .then((s) => {
          if (cancelled) return
          setStatus(s)
          setReachable(true)
        })
        .catch(() => !cancelled && setReachable(false))
    void check()
    const t = setInterval(check, fast ? 2000 : 10000)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [fast, tick])

  return { status, reachable, refresh: () => setTick((x) => x + 1) }
}
