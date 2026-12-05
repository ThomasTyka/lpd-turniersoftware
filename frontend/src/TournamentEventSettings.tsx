import { useEffect, useState } from 'react'
import { api, type LeinwandStartValues, type Tournament } from './api'
import { useShowLegacyModes, useShowStage2Monitors } from './legacyModes'
import { DANGER, SUCCESS, TEXT_FAINT, TEXT_MUTED, sectionHeadingStyle } from './theme'

const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.8rem' }
const rowStyle: React.CSSProperties = { display: 'flex', gap: '0.9rem', flexWrap: 'wrap', alignItems: 'flex-end' }

/**
 * Einstellungen aus P1-21, die über Runden/„beste X“ hinausgehen:
 * Finalplätze (nur bis Finalstart), Haltezeit Siegerehrung, Sound,
 * Board-Monitore (Stufe 1 fest „nein“, S-04), Leinwand-Startwerte und der
 * Schalter „X01 und Teams anzeigen“ (E-01). Alles im laufenden Turnier
 * änderbar. Finalplätze, Haltezeit, Sound und Leinwand werden ab hier
 * gespeichert und von den Paketen 4–6 angewendet.
 */
export function TournamentEventSettings({ eventId, tournament, onSaved }: { eventId: string; tournament: Tournament; onSaved: () => void }) {
  const finalLocked = tournament.status === 'FinalStarted' || tournament.status === 'Finished'
  const [finalPlaces, setFinalPlaces] = useState(String(tournament.finalPlaces))
  const [holdSeconds, setHoldSeconds] = useState(String(tournament.ceremonyHoldSeconds))
  const [sound, setSound] = useState(tournament.soundEnabled)
  const [leinwand, setLeinwand] = useState<LeinwandStartValues | null>(null)
  const [showLegacy, setShowLegacy] = useShowLegacyModes()
  const [showStage2, setShowStage2] = useShowStage2Monitors()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    setFinalPlaces(String(tournament.finalPlaces))
    setHoldSeconds(String(tournament.ceremonyHoldSeconds))
    setSound(tournament.soundEnabled)
  }, [tournament.finalPlaces, tournament.ceremonyHoldSeconds, tournament.soundEnabled])

  useEffect(() => {
    api
      .getLeinwandSettings(eventId)
      .then((s) => setLeinwand({ output: s.output ?? 'TV', scrollSeconds: s.scrollSeconds ?? 8, scrollStepRows: s.scrollStepRows ?? 5 }))
      .catch(() => setLeinwand({ output: 'TV', scrollSeconds: 8, scrollStepRows: 5 }))
  }, [eventId])

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      await api.setTournamentEventSettings(eventId, tournament.id, {
        finalPlaces: Number(finalPlaces),
        ceremonyHoldSeconds: Number(holdSeconds),
        soundEnabled: sound,
      })
      if (leinwand) await api.setLeinwandStartValues(eventId, leinwand)
      setMessage({ ok: true, text: 'Gespeichert.' })
      onSaved()
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : String(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} data-testid="tournament-event-settings">
      <div>
        <p style={sectionHeadingStyle()}>Finale und Siegerehrung</p>
        <div style={{ ...rowStyle, marginTop: '0.5rem' }}>
          <label style={fieldStyle}>
            Finalplätze
            <input
              type="number"
              min="2"
              value={finalPlaces}
              disabled={finalLocked}
              onChange={(e) => setFinalPlaces(e.target.value)}
              style={{ width: '6rem' }}
              title={finalLocked ? 'Nach dem Finalstart nicht mehr änderbar' : undefined}
            />
          </label>
          <label style={fieldStyle}>
            Haltezeit Siegerehrung (s)
            <input type="number" min="5" max="600" value={holdSeconds} onChange={(e) => setHoldSeconds(e.target.value)} style={{ width: '6rem' }} />
          </label>
          <label style={{ ...fieldStyle, flexDirection: 'row', alignItems: 'center', gap: '0.45rem', paddingBottom: '0.45rem' }}>
            <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
            Sound bei Siegerehrung/Finalstart
          </label>
          <div style={{ ...fieldStyle, paddingBottom: '0.45rem', color: TEXT_MUTED }}>
            Board-Monitore
            <span style={{ fontWeight: 600, color: TEXT_FAINT }}>nein (Stufe 1)</span>
          </div>
        </div>
        {finalLocked && <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>Finalplätze sind nach dem Finalstart gesperrt.</p>}
      </div>

      <div>
        <p style={sectionHeadingStyle()}>Leinwand-Startwerte</p>
        {leinwand && (
          <div style={{ ...rowStyle, marginTop: '0.5rem' }}>
            <label style={fieldStyle}>
              Ausgabe
              <select value={leinwand.output} onChange={(e) => setLeinwand({ ...leinwand, output: e.target.value as 'TV' | 'Beamer' })}>
                <option value="TV">TV</option>
                <option value="Beamer">Beamer</option>
              </select>
            </label>
            <label style={fieldStyle}>
              Tempo (s pro Schritt)
              <input
                type="number"
                min="2"
                max="120"
                value={leinwand.scrollSeconds}
                onChange={(e) => setLeinwand({ ...leinwand, scrollSeconds: Number(e.target.value) })}
                style={{ width: '6rem' }}
              />
            </label>
            <label style={fieldStyle}>
              Schrittweite (Zeilen)
              <input
                type="number"
                min="1"
                max="50"
                value={leinwand.scrollStepRows}
                onChange={(e) => setLeinwand({ ...leinwand, scrollStepRows: Number(e.target.value) })}
                style={{ width: '6rem' }}
              />
            </label>
          </div>
        )}
        <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>Die Leinwand nutzt diese Werte ab Paket 4.</p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
        <button type="button" className="primary" onClick={save} disabled={saving}>
          {saving ? 'Wird gespeichert…' : 'Einstellungen speichern'}
        </button>
        {message && <span style={{ fontSize: '0.8rem', color: message.ok ? SUCCESS : DANGER }}>{message.text}</span>}
      </div>

      <div style={{ borderTop: '1px solid #39424b', paddingTop: '0.8rem' }}>
        <label style={{ ...fieldStyle, flexDirection: 'row', alignItems: 'center', gap: '0.45rem' }}>
          <input type="checkbox" checked={showLegacy} onChange={(e) => setShowLegacy(e.target.checked)} data-testid="toggle-legacy" />
          X01 und Teams anzeigen
        </label>
        <p style={{ margin: '0.3rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>
          In v2 ausgeblendet (E-01). Gilt auf diesem Laptop für alle Events.
        </p>
        <label style={{ ...fieldStyle, flexDirection: 'row', alignItems: 'center', gap: '0.45rem', marginTop: '0.7rem' }}>
          <input type="checkbox" checked={showStage2} onChange={(e) => setShowStage2(e.target.checked)} data-testid="toggle-stage2" />
          Board-Monitore (Stufe 2) anzeigen
        </label>
        <p style={{ margin: '0.3rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>
          Bereich „Board-Monitore“ im Reiter Geräte – erst mit der neuen Boardanlage nötig. Gilt auf diesem Laptop für alle Events.
        </p>
      </div>
    </div>
  )
}
