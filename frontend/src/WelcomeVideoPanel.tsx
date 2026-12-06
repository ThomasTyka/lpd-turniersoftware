import { useRef, useState } from 'react'
import { api } from './api'
import { BORDER, DANGER, TEXT_FAINT, TEXT_MUTED } from './theme'

/**
 * Welcome-Video (E-46, Thomas 06.12.2026): Thomas erstellt das animierte
 * Video selbst und lädt es hier pro Event hoch (MP4, quer 1920 × 1080).
 * Die Leinwand spielt es bei „Leinwand zeigt → Welcome“ in Schleife; ohne
 * Video bleibt die einfache Ersatzanzeige.
 */
export function WelcomeVideoPanel({ eventId, videoPath, onSaved }: { eventId: string; videoPath: string | null; onSaved: () => void }) {
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const version = videoPath ? videoPath.split('/').pop() : null

  const upload = async (file: File) => {
    setError(null)
    setInfo(null)
    if (file.type !== 'video/mp4' && !file.name.toLowerCase().endsWith('.mp4')) {
      setError('Bitte eine MP4-Datei wählen.')
      return
    }
    // Format prüfen: quer 1920 × 1080 empfohlen (nur Hinweis).
    const url = URL.createObjectURL(file)
    const meta = await new Promise<{ w: number; h: number; d: number } | null>((resolve) => {
      const v = document.createElement('video')
      v.preload = 'metadata'
      v.onloadedmetadata = () => resolve({ w: v.videoWidth, h: v.videoHeight, d: v.duration })
      v.onerror = () => resolve(null)
      v.src = url
    })
    URL.revokeObjectURL(url)
    setProgress(0)
    try {
      await api.uploadWelcomeVideo(eventId, new File([file], file.name, { type: 'video/mp4' }), setProgress)
      if (meta) {
        const hint = meta.w !== 1920 || meta.h !== 1080 ? ` – Achtung: ${meta.w} × ${meta.h}, die Leinwand ist 1920 × 1080.` : ''
        setInfo(`Hochgeladen: ${meta.w} × ${meta.h}, ${Math.round(meta.d)} s, ${(file.size / 1024 / 1024).toFixed(1)} MB${hint}`)
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setProgress(null)
    }
  }

  const remove = async () => {
    if (!window.confirm('Welcome-Video entfernen? Die Leinwand zeigt dann die einfache Ersatzanzeige.')) return
    await api.deleteWelcomeVideo(eventId)
    setInfo(null)
    onSaved()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }} data-testid="welcome-video-panel">
      {error && (
        <p role="alert" style={{ color: DANGER, margin: 0 }}>
          {error}
        </p>
      )}
      {version ? (
        <video
          key={version}
          src={api.welcomeVideoUrl(eventId, version)}
          controls
          muted
          loop
          playsInline
          data-testid="welcome-video-preview"
          style={{ width: 480, maxWidth: '100%', aspectRatio: '16 / 9', borderRadius: '0.6rem', border: `1px solid ${BORDER}`, background: '#000' }}
        />
      ) : (
        <p style={{ margin: 0, color: TEXT_MUTED, fontSize: '0.85rem' }}>
          Noch kein Welcome-Video – die Leinwand zeigt bei „Welcome“ die einfache Ersatzanzeige.
        </p>
      )}
      {info && <span style={{ fontSize: '0.8rem', color: TEXT_FAINT }}>{info}</span>}
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4"
        style={{ display: 'none' }}
        data-testid="welcome-video-file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) upload(file)
          e.target.value = ''
        }}
      />
      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" className={version ? undefined : 'primary'} disabled={progress !== null} onClick={() => inputRef.current?.click()}>
          {version ? 'Anderes Video hochladen' : 'Welcome-Video hochladen'}
        </button>
        {version && (
          <button type="button" disabled={progress !== null} onClick={remove}>
            Entfernen
          </button>
        )}
        {progress !== null && (
          <span style={{ color: TEXT_MUTED, fontSize: '0.85rem' }} data-testid="welcome-video-progress">
            Wird hochgeladen … {Math.round(progress * 100)} %
          </span>
        )}
      </div>
      <p style={{ margin: 0, fontSize: '0.8rem', color: TEXT_MUTED, maxWidth: '34rem' }}>
        MP4, quer 1920 × 1080 (wie die bisherigen Welcome-Videos), bis 500 MB. Läuft auf der Leinwand bei „Welcome“ ohne Ton in Endlosschleife.
      </p>
    </div>
  )
}
