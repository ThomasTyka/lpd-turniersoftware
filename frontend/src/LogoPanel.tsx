import { useRef, useState } from 'react'
import { api } from './api'
import { BORDER, DANGER, TEXT_FAINT, TEXT_MUTED } from './theme'

/**
 * Kundenlogo hochladen (Reiter „Logo“ und nach „Event anlegen“).
 * Seit E-32 (01.12.2026) gibt es keine Kundenfarben mehr – hier wird nur
 * noch das Logo verwaltet. Es erscheint immer auf heller Fläche (D-04),
 * deshalb zeigt auch die Vorschau es auf Weiß.
 */
export function LogoPanel({
  eventId,
  hasLogo,
  logoVersion,
  onSaved,
}: {
  eventId: string
  hasLogo: boolean
  logoVersion: string | null
  onSaved: () => void
}) {
  const [stagedFile, setStagedFile] = useState<File | null>(null)
  const [stagedPreviewUrl, setStagedPreviewUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const pickFile = (file: File) => {
    setError(null)
    if (stagedPreviewUrl) URL.revokeObjectURL(stagedPreviewUrl)
    setStagedFile(file)
    setStagedPreviewUrl(URL.createObjectURL(file))
  }

  const handleUpload = async () => {
    if (!stagedFile) return
    setUploading(true)
    setError(null)
    try {
      await api.uploadLogo(eventId, stagedFile)
      setStagedFile(null)
      if (stagedPreviewUrl) URL.revokeObjectURL(stagedPreviewUrl)
      setStagedPreviewUrl(null)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {error && (
        <p role="alert" style={{ color: DANGER, margin: 0 }}>
          {error}
        </p>
      )}

      <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div
          style={{
            width: '14rem',
            height: '7rem',
            borderRadius: '0.6rem',
            border: `1px solid ${BORDER}`,
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
            padding: '0.6rem',
            boxSizing: 'border-box',
          }}
        >
          {stagedPreviewUrl ? (
            <img src={stagedPreviewUrl} alt="Neues Logo (Vorschau)" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          ) : hasLogo ? (
            <img src={api.logoUrl(eventId, logoVersion)} alt="Kundenlogo" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          ) : (
            <span style={{ fontSize: '0.8rem', color: TEXT_FAINT, textAlign: 'center' }}>Kein Logo</span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) pickFile(file)
              e.target.value = ''
            }}
          />
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button type="button" onClick={() => fileInputRef.current?.click()}>
              {hasLogo || stagedFile ? 'Anderes Logo wählen' : 'Logo wählen'}
            </button>
            {stagedFile && (
              <button type="button" className="primary" onClick={handleUpload} disabled={uploading}>
                {uploading ? 'Wird hochgeladen…' : 'Hochladen'}
              </button>
            )}
          </div>
          <p style={{ margin: 0, fontSize: '0.8rem', color: TEXT_MUTED, maxWidth: '26rem' }}>
            PNG, JPG oder SVG. Das Logo erscheint immer auf heller Fläche – auf Tablet, Leinwand und im Kunden-PDF.
          </p>
        </div>
      </div>
    </div>
  )
}
