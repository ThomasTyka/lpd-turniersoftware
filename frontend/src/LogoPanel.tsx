import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { LogoBadge } from './LogoBadge'
import { analyzeLogo, effectiveMode, parseLogoStyle, type LogoMode, type LogoStyle } from './logoAnalysis'
import { BORDER, DANGER, TEXT_FAINT, TEXT_MUTED } from './theme'

const MODE_LABELS: Record<LogoMode, string> = {
  plate: 'Auf heller Fläche',
  direct: 'Direkt auf Schwarz',
  own: 'Mit eigenem Hintergrund',
}

/**
 * Kundenlogo (Reiter „Logo“ und nach „Event anlegen“) – E-50, Thomas 06.12.2026:
 * Beim Hochladen wertet die Software das Logo aus (Rand weg, hell/dunkel,
 * Farben) und zeigt eine Vorschau so, wie es auf Leinwand und Tablet wirkt.
 * Die Darstellung lässt sich umstellen, der Innenabstand anpassen; ältere
 * Logos lassen sich „neu aufbereiten“.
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
  const [staged, setStaged] = useState<{ previewUrl: string; blob: Blob; style: LogoStyle } | null>(null)
  const [current, setCurrent] = useState<{ version: string | null; style: LogoStyle | null } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadCurrent = () =>
    api
      .getBranding(eventId)
      .then((b) => setCurrent({ version: b.hasLogo ? b.logoVersion : null, style: parseLogoStyle(b.logoStyle) }))
      .catch(() => {})

  useEffect(() => {
    loadCurrent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, hasLogo, logoVersion])

  const pickFile = async (file: File) => {
    setError(null)
    setBusy('Logo wird ausgewertet …')
    try {
      if (staged) URL.revokeObjectURL(staged.previewUrl)
      setStagedFile(file)
      setStaged(await analyzeLogo(file))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStagedFile(null)
      setStaged(null)
    } finally {
      setBusy(null)
    }
  }

  const upload = async () => {
    if (!stagedFile || !staged) return
    setBusy('Wird hochgeladen …')
    setError(null)
    try {
      await api.uploadLogo(eventId, stagedFile)
      await api.uploadLogoDisplay(eventId, staged.blob, JSON.stringify(staged.style))
      URL.revokeObjectURL(staged.previewUrl)
      setStaged(null)
      setStagedFile(null)
      await loadCurrent()
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  // Bestehendes Logo aus dem Original neu auswerten (Darstellung und Abstand bleiben).
  const reprocess = async () => {
    setBusy('Logo wird neu aufbereitet …')
    setError(null)
    try {
      const result = await analyzeLogo(api.originalLogoUrl(eventId, current?.version), current?.style)
      await api.uploadLogoDisplay(eventId, result.blob, JSON.stringify(result.style))
      URL.revokeObjectURL(result.previewUrl)
      await loadCurrent()
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  const changeStyle = async (patch: Partial<LogoStyle>) => {
    if (staged) {
      setStaged({ ...staged, style: { ...staged.style, ...patch } })
      return
    }
    if (!current?.style) return
    const next = { ...current.style, ...patch }
    setCurrent({ ...current, style: next })
    try {
      await api.setLogoStyle(eventId, JSON.stringify(next))
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const showing = staged
    ? { src: staged.previewUrl, style: staged.style, label: 'Vorschau (noch nicht gespeichert)' }
    : current?.version
      ? { src: api.logoUrl(eventId, current.version), style: current.style, label: 'Aktuelles Logo' }
      : null
  const style = showing?.style ?? null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} data-testid="logo-panel">
      {error && (
        <p role="alert" style={{ color: DANGER, margin: 0 }}>
          {error}
        </p>
      )}

      {showing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.78rem', color: TEXT_FAINT }}>{showing.label} – so wirkt es auf Leinwand, Tablet und im PDF:</span>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Preview title="Leinwand (dunkel)" background="#050608">
              <LogoBadge src={showing.src} style={style} height={110} maxWidth={420} testId="logo-preview-dark" />
            </Preview>
            <Preview title="Tablet-Kopfzeile" background="#0b0e12">
              <LogoBadge src={showing.src} style={style} height={44} maxWidth={140} />
            </Preview>
            <Preview title="Beamer / PDF (hell)" background="#eef0f2">
              <LogoBadge src={showing.src} style={style} height={110} maxWidth={420} onLight />
            </Preview>
          </div>
          {!style && (
            <span style={{ fontSize: '0.8rem', color: '#f4c52d' }}>Dieses Logo ist noch nicht aufbereitet – „Neu aufbereiten“ schneidet den Rand weg und setzt es passend.</span>
          )}
        </div>
      )}

      {style && (
        <div style={{ display: 'flex', gap: '1.4rem', flexWrap: 'wrap', alignItems: 'flex-end', fontSize: '0.85rem' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', color: TEXT_MUTED, fontSize: '0.8rem' }}>
            Darstellung
            <select value={style.mode} data-testid="logo-mode" onChange={(e) => changeStyle({ mode: e.target.value as LogoStyle['mode'] })}>
              <option value="auto">Automatisch ({MODE_LABELS[style.detected]})</option>
              {(Object.keys(MODE_LABELS) as LogoMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </label>
          {effectiveMode(style) === 'plate' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', color: TEXT_MUTED, fontSize: '0.8rem' }}>
              Innenabstand {Math.round(style.padding * 100)} %
              <input
                type="range"
                min={0}
                max={0.3}
                step={0.02}
                value={style.padding}
                onChange={(e) => changeStyle({ padding: Number(e.target.value) })}
                style={{ width: '12rem' }}
              />
            </label>
          )}
          {style.colors.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', color: TEXT_MUTED, fontSize: '0.8rem' }}>
              Logofarben (Hilfe fürs Welcome-Video)
              <div style={{ display: 'flex', gap: '0.4rem' }} data-testid="logo-colors">
                {style.colors.map((c) => (
                  <span
                    key={c}
                    title={c === style.accent ? `${c} – Akzent` : c}
                    style={{ width: 28, height: 28, borderRadius: 6, background: c, border: c === style.accent ? '3px solid #f4c52d' : `1px solid ${BORDER}`, boxSizing: 'border-box' }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml"
          style={{ display: 'none' }}
          data-testid="logo-file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) pickFile(file)
            e.target.value = ''
          }}
        />
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={busy !== null}>
            {hasLogo || current?.version || stagedFile ? 'Anderes Logo wählen' : 'Logo wählen'}
          </button>
          {staged && (
            <button type="button" className="primary" onClick={upload} disabled={busy !== null} data-testid="logo-upload">
              Hochladen
            </button>
          )}
          {!staged && current?.version && (
            <button type="button" onClick={reprocess} disabled={busy !== null} data-testid="logo-reprocess">
              Neu aufbereiten
            </button>
          )}
          {busy && <span style={{ color: TEXT_MUTED, alignSelf: 'center' }}>{busy}</span>}
        </div>
        <p style={{ margin: 0, fontSize: '0.8rem', color: TEXT_MUTED, maxWidth: '34rem' }}>
          PNG, JPG oder SVG. Die Software schneidet den Rand weg, erkennt helle und dunkle Logos und setzt sie passend: dunkle Schrift auf eine helle
          Fläche, helle Logos direkt auf Schwarz, Logos mit eigenem farbigem Hintergrund so, wie sie sind.
        </p>
      </div>
    </div>
  )
}

function Preview({ title, background, children }: { title: string; background: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={{ fontSize: '0.72rem', color: TEXT_FAINT }}>{title}</span>
      <div style={{ minWidth: 200, height: 150, padding: '0 20px', borderRadius: '0.6rem', border: `1px solid ${BORDER}`, background, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </div>
    </div>
  )
}
