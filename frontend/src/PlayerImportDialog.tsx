import { useMemo, useRef, useState } from 'react'
import { api, type ImportPlayersResult } from './api'
import {
  EMPTY_MAPPING,
  FIELD_LABELS,
  guessMapping,
  looksLikeHeader,
  readTable,
  toImportRows,
  type ColumnMapping,
  type ImportField,
  type RawTable,
} from './playerImportParsing'
import { DANGER, SUCCESS, TEXT_FAINT, TEXT_MUTED, panelHeadStyle, panelStyle, sectionHeadingStyle, tableStyle, tdStyle, thStyle } from './theme'

const FIELDS: ImportField[] = ['firstName', 'lastName', 'fullName', 'nickname', 'team']
const PREVIEW_ROWS = 6

function columnName(index: number, header: string[] | undefined, hasHeader: boolean): string {
  const letter = index < 26 ? String.fromCharCode(65 + index) : `${index + 1}`
  const title = hasHeader ? header?.[index]?.trim() : ''
  return title ? `${letter}: ${title}` : `Spalte ${letter}`
}

/**
 * Spieler-Import (P1-22): Datei (CSV mit Komma/Semikolon/Tab oder Excel .xlsx)
 * wählen → Vorschau → Spalten zuordnen → importieren → Zusammenfassung
 * „Datei: 73 Zeilen → 70 importiert, 3 übersprungen“ mit Zeile und Grund
 * jeder übersprungenen Zeile. Die Datei wird nur im Browser gelesen; an den
 * Server gehen die zugeordneten Zeilen.
 */
export function PlayerImportDialog({ eventId, onImported, onClose }: { eventId: string; onImported: () => void; onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [table, setTable] = useState<RawTable | null>(null)
  const [hasHeader, setHasHeader] = useState(true)
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportPlayersResult | null>(null)

  const columnCount = useMemo(() => (table ? Math.max(0, ...table.map((r) => r.length)) : 0), [table])
  const rows = useMemo(() => (table ? toImportRows(table, mapping, hasHeader) : []), [table, mapping, hasHeader])
  const nameMapped = mapping.fullName >= 0 || (mapping.firstName >= 0 && mapping.lastName >= 0)

  const reset = () => {
    setFileName(null)
    setTable(null)
    setMapping(EMPTY_MAPPING)
    setResult(null)
    setError(null)
  }

  const loadFile = async (file: File) => {
    reset()
    setBusy(true)
    try {
      const t = await readTable(file)
      if (t.length === 0) throw new Error('Die Datei ist leer.')
      const header = looksLikeHeader(t[0])
      setFileName(file.name)
      setTable(t)
      setHasHeader(header)
      setMapping(guessMapping(t[0], header, Math.max(...t.map((r) => r.length))))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const setField = (field: ImportField, column: number) => {
    setMapping((m) => {
      const next = { ...m, [field]: column }
      // „Name in einer Spalte“ und Vorname/Nachname schließen sich aus.
      if (field === 'fullName' && column >= 0) {
        next.firstName = -1
        next.lastName = -1
      }
      if ((field === 'firstName' || field === 'lastName') && column >= 0) next.fullName = -1
      return next
    })
  }

  const runImport = async () => {
    setBusy(true)
    setError(null)
    try {
      const outcome = await api.importPlayerRows(eventId, rows)
      setResult(outcome)
      onImported()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const header = table?.[0]

  return (
    <div style={panelStyle()} data-testid="player-import">
      <div style={panelHeadStyle()}>
        <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Spieler importieren</h2>
        <button type="button" onClick={onClose}>
          {result ? 'Fertig' : 'Abbrechen'}
        </button>
      </div>

      <div style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {error && (
          <p role="alert" style={{ color: DANGER, margin: 0 }}>
            {error}
          </p>
        )}

        {/* 1. Datei */}
        {!result && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              style={{ display: 'none' }}
              data-testid="import-file"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) loadFile(file)
                e.target.value = ''
              }}
            />
            <button type="button" className={table ? undefined : 'primary'} disabled={busy} onClick={() => fileInput.current?.click()}>
              {table ? 'Andere Datei wählen' : 'Datei wählen …'}
            </button>
            <span style={{ fontSize: '0.8rem', color: TEXT_MUTED }}>
              {fileName ?? 'Excel (.xlsx) oder CSV (Komma oder Semikolon). Alte .xls-Dateien bitte vorher als .xlsx speichern.'}
            </span>
          </div>
        )}

        {/* 2. Zuordnung + Vorschau */}
        {table && !result && (
          <>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
              <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
              Erste Zeile ist eine Überschrift
            </label>

            <div>
              <p style={sectionHeadingStyle()}>Spalten zuordnen</p>
              <div style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                {FIELDS.map((field) => (
                  <label key={field} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.8rem' }}>
                    {FIELD_LABELS[field]}
                    <select value={mapping[field]} onChange={(e) => setField(field, Number(e.target.value))} data-testid={`map-${field}`}>
                      <option value={-1}>—</option>
                      {Array.from({ length: columnCount }, (_, i) => (
                        <option key={i} value={i}>
                          {columnName(i, header, hasHeader)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>
                „Name in einer Spalte“: das letzte Wort wird der Nachname. Die Team-Spalte wird gespeichert, Teams sind in v2 noch ausgeblendet.
              </p>
            </div>

            <div>
              <p style={sectionHeadingStyle()}>
                Vorschau ({rows.length} {rows.length === 1 ? 'Zeile' : 'Zeilen'} mit Inhalt)
              </p>
              <table style={{ ...tableStyle(), marginTop: '0.4rem' }} data-testid="import-preview">
                <thead>
                  <tr>
                    <th style={thStyle()}>Zeile</th>
                    <th style={thStyle()}>Vorname</th>
                    <th style={thStyle()}>Nachname</th>
                    <th style={thStyle()}>Spitzname</th>
                    <th style={thStyle()}>Team</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, PREVIEW_ROWS).map((r) => (
                    <tr key={r.line}>
                      <td style={{ ...tdStyle(), color: TEXT_FAINT }}>{r.line}</td>
                      <td style={tdStyle()}>{r.firstName || <span style={{ color: DANGER }}>fehlt</span>}</td>
                      <td style={tdStyle()}>{r.lastName || <span style={{ color: DANGER }}>fehlt</span>}</td>
                      <td style={tdStyle()}>{r.nickname}</td>
                      <td style={tdStyle()}>{r.team}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > PREVIEW_ROWS && <p style={{ margin: '0.3rem 0 0', fontSize: '0.75rem', color: TEXT_FAINT }}>… und {rows.length - PREVIEW_ROWS} weitere</p>}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <button type="button" className="primary" disabled={busy || !nameMapped || rows.length === 0} onClick={runImport} data-testid="import-run">
                {busy ? 'Importiert …' : `${rows.length} Zeilen importieren`}
              </button>
              {!nameMapped && <span style={{ fontSize: '0.8rem', color: DANGER }}>Bitte Vorname und Nachname oder „Name in einer Spalte“ zuordnen.</span>}
            </div>
          </>
        )}

        {/* 3. Zusammenfassung */}
        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }} data-testid="import-summary">
            <p style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
              Datei: {result.totalRows} Zeilen → <span style={{ color: SUCCESS }}>{result.created} importiert</span>,{' '}
              <span style={{ color: result.skipped > 0 ? DANGER : TEXT_MUTED }}>{result.skipped} übersprungen</span>
            </p>
            <p style={{ margin: 0, fontSize: '0.85rem', color: TEXT_MUTED }}>
              Jetzt im Event: {result.playersInEvent} Spieler
              {result.teamsCreated > 0 ? ` · ${result.teamsCreated} Teams neu angelegt` : ''}
            </p>
            {result.skippedRows.length > 0 && (
              <table style={tableStyle()} data-testid="import-skipped">
                <thead>
                  <tr>
                    <th style={thStyle()}>Zeile</th>
                    <th style={thStyle()}>Name</th>
                    <th style={thStyle()}>Grund</th>
                  </tr>
                </thead>
                <tbody>
                  {result.skippedRows.map((s) => (
                    <tr key={s.line}>
                      <td style={tdStyle()}>{s.line}</td>
                      <td style={tdStyle()}>{s.name || '—'}</td>
                      <td style={{ ...tdStyle(), color: TEXT_MUTED }}>{s.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p style={{ margin: 0, fontSize: '0.75rem', color: TEXT_FAINT }}>
              Einen zweiten gleichen Namen bei Bedarf von Hand anlegen, z. B. „Peter Müller2“ (E-26).
            </p>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="button" onClick={reset}>
                Weitere Datei importieren
              </button>
              <button type="button" className="primary" onClick={onClose}>
                Fertig
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
