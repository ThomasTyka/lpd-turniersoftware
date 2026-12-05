import type { ImportPlayerRow } from './api'

/** Rohe Tabelle aus der Datei: Zeilen × Zellen, alles als Text. */
export type RawTable = string[][]

export type ImportField = 'firstName' | 'lastName' | 'fullName' | 'nickname' | 'team'

/** Spaltenindex je Feld; -1 = nicht zugeordnet. */
export type ColumnMapping = Record<ImportField, number>

export const EMPTY_MAPPING: ColumnMapping = { firstName: -1, lastName: -1, fullName: -1, nickname: -1, team: -1 }

export const FIELD_LABELS: Record<ImportField, string> = {
  firstName: 'Vorname',
  lastName: 'Nachname',
  fullName: 'Name in einer Spalte',
  nickname: 'Spitzname',
  team: 'Team',
}

/**
 * Liest eine CSV-/Textdatei. Excel speichert CSV in Deutschland oft in der
 * Windows-Kodierung (ä, ö, ü, ß sonst kaputt) – darum erst UTF-8 streng
 * versuchen, sonst Windows-1252.
 */
export async function readTextFile(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes)
  }
  return text.replace(/^﻿/, '')
}

/** Erkennt das Trennzeichen an der ersten Zeile mit Inhalt: Semikolon, Komma oder Tab. */
export function detectSeparator(text: string): ';' | ',' | '\t' {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? ''
  let inQuotes = false
  const counts = { ';': 0, ',': 0, '\t': 0 }
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes && (ch === ';' || ch === ',' || ch === '\t')) counts[ch]++
  }
  if (counts['\t'] > counts[';'] && counts['\t'] > counts[',']) return '\t'
  return counts[';'] >= counts[','] && counts[';'] > 0 ? ';' : ','
}

/** CSV nach RFC 4180 (Anführungszeichen, "" als Escape, Zeilenumbruch in Anführungszeichen). */
export function parseCsv(text: string, separator: string): RawTable {
  const rows: RawTable = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else inQuotes = false
      } else cell += ch
    } else if (ch === '"') inQuotes = true
    else if (ch === separator) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.map((r) => r.map((c) => c.trim()))
}

/** Excel (.xlsx), erstes Tabellenblatt. Die Bibliothek wird erst bei Bedarf geladen. */
export async function readXlsx(file: File): Promise<RawTable> {
  const { default: readXlsxFile } = await import('read-excel-file')
  const rows = await readXlsxFile(file)
  return rows.map((r) =>
    r.map((c) => {
      if (c === null || c === undefined) return ''
      if (c instanceof Date) return c.toLocaleDateString('de-DE')
      return String(c).trim()
    }),
  )
}

export async function readTable(file: File): Promise<RawTable> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.xlsx')) return readXlsx(file)
  if (name.endsWith('.xls')) throw new Error('Alte Excel-Dateien (.xls) bitte in Excel als .xlsx oder .csv speichern.')
  const text = await readTextFile(file)
  return parseCsv(text, detectSeparator(text))
}

const HEADER_PATTERNS: [ImportField, RegExp][] = [
  ['firstName', /^(vorname|first ?name|firstname|given ?name)$/i],
  ['lastName', /^(nachname|familienname|last ?name|lastname|surname|name, ?nach)$/i],
  ['nickname', /(spitzname|nickname|nick|anzeigename)/i],
  ['team', /(team|mannschaft|gruppe|abteilung|firma)/i],
  ['fullName', /^(name|vollständiger name|spieler|teilnehmer|teilnehmer ?name|spielername)$/i],
]

/** Sieht die erste Zeile wie eine Überschrift aus? */
export function looksLikeHeader(row: string[] | undefined): boolean {
  if (!row) return false
  return row.some((c) => HEADER_PATTERNS.some(([, re]) => re.test(c.trim())))
}

/** Zuordnung aus den Überschriften vorbelegen; ohne Überschrift: Spalte 1 = Vorname, 2 = Nachname. */
export function guessMapping(header: string[] | undefined, hasHeader: boolean, columnCount: number): ColumnMapping {
  const mapping = { ...EMPTY_MAPPING }
  if (hasHeader && header) {
    header.forEach((c, i) => {
      const hit = HEADER_PATTERNS.find(([field, re]) => mapping[field] === -1 && re.test(c.trim()))
      if (hit) mapping[hit[0]] = i
    })
    if (mapping.firstName >= 0 && mapping.lastName >= 0) mapping.fullName = -1
    return mapping
  }
  if (columnCount >= 2) {
    mapping.firstName = 0
    mapping.lastName = 1
  } else if (columnCount === 1) {
    mapping.fullName = 0
  }
  return mapping
}

/** „Anna Maria Berg“ → Vorname „Anna Maria“, Nachname „Berg“ (letztes Wort). */
export function splitFullName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 1) return { firstName: parts[0] ?? '', lastName: '' }
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] }
}

/**
 * Wandelt die Tabelle mit der Zuordnung in Import-Zeilen. Ganz leere Zeilen
 * zählen nicht mit. `line` ist die Zeilennummer in der Datei (wie in Excel).
 */
export function toImportRows(table: RawTable, mapping: ColumnMapping, hasHeader: boolean): ImportPlayerRow[] {
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '')
  const result: ImportPlayerRow[] = []
  table.forEach((r, index) => {
    if (hasHeader && index === 0) return
    if (r.every((c) => c.trim() === '')) return
    let firstName = cell(r, mapping.firstName)
    let lastName = cell(r, mapping.lastName)
    if (mapping.fullName >= 0) {
      const split = splitFullName(cell(r, mapping.fullName))
      firstName = split.firstName
      lastName = split.lastName
    }
    result.push({ line: index + 1, firstName, lastName, nickname: cell(r, mapping.nickname), team: cell(r, mapping.team) })
  })
  return result
}
