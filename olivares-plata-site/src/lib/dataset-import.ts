/**
 * General data tables (not poll templates): World Bank / INEGI / CONAPO style sheets.
 * Finds the header row, the label column, numeric columns and, when the columns are years,
 * treats the table as a time series. Pure function, like survey-import.
 */
import type { Cell, SheetIn } from "@/lib/survey-import"

export type DataRow = { label: string; code?: string; aggregate: boolean; values: (number | null)[] }
export type Dataset = {
  sheet: string
  title: string
  source?: string
  updated?: string
  note?: string
  columns: string[]          // numeric column headers (years for a time series)
  timeSeries: boolean
  rows: DataRow[]
  aggregatesKnown: boolean   // true when a metadata sheet told us which rows are regions/groups
}
export type DatasetResult = { dataset: Dataset | null; problems: string[] }

const str = (c: Cell) => (c instanceof Date ? c.toISOString().slice(0, 10) : c == null ? "" : String(c).trim())
const num = (c: Cell): number | null => {
  if (typeof c === "number" && isFinite(c)) return c
  if (typeof c === "string" && c.trim()) {
    const s = c.replace(/\s/g, "")
    const n = Number(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,(?=\d{3}\b)/g, "").replace(",", "."))
    return isFinite(n) ? n : null
  }
  return null
}
const isYear = (h: string) => /^(19|20)\d{2}$/.test(h)
const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase()

function analyseSheet(s: SheetIn) {
  const rows = s.data
  // Header = first row with ≥ 3 filled cells followed by a row that has numbers.
  let h = -1
  for (let i = 0; i < Math.min(rows.length - 1, 40); i++) {
    const filled = rows[i].filter(c => str(c) !== "").length
    const nextNums = (rows[i + 1] ?? []).filter(c => num(c) != null).length
    if (filled >= 3 && nextNums >= 2) { h = i; break }
  }
  if (h < 0) return null
  const head = rows[h].map(str)
  const body = rows.slice(h + 1).filter(r => r.some(c => str(c) !== ""))
  const numericCols = head.map((_, j) => j).filter(j => {
    const vals = body.map(r => r[j]).filter(c => str(c) !== "")
    if (!(vals.length > 0 && vals.filter(c => num(c) != null).length / vals.length >= 0.8 && head[j] !== "")) return false
    // Quality-control columns (0/1 flags such as replaced_0_with_na_*) are not statistics.
    if (/(^|[_\s])(replaced|flag|imputed|imputado|missing|dummy)([_\s]|$)|with_na/i.test(head[j])) return false
    if (vals.every(c => num(c) === 0 || num(c) === 1)) return false
    return true
  })
  const textCols = head.map((_, j) => j).filter(j => !numericCols.includes(j) && body.some(r => str(r[j]) !== ""))
  if (!numericCols.length || !textCols.length) return null
  return { h, head, body, numericCols, textCols, score: numericCols.length * body.length }
}

export function importDataset(sheets: SheetIn[]): DatasetResult {
  const problems: string[] = []
  const candidates = sheets.map(s => ({ s, a: analyseSheet(s) })).filter(x => x.a).sort((x, y) => y.a!.score - x.a!.score)
  if (!candidates.length) return { dataset: null, problems: ["No encontré una tabla con encabezados y columnas numéricas."] }
  const { s, a } = candidates[0] as { s: SheetIn; a: NonNullable<ReturnType<typeof analyseSheet>> }

  // Label column: the text column with the most distinct values; a short-code column (ISO, clave) if present.
  const distinct = (j: number) => new Set(a.body.map(r => str(r[j]))).size
  const textCols = [...a.textCols].sort((x, y) => distinct(y) - distinct(x))
  const codeCol = textCols.find(j => a.body.every(r => /^[A-Z0-9]{2,5}$/.test(str(r[j])) || !str(r[j])))
  const labelCol = textCols.find(j => j !== codeCol) ?? textCols[0]
  // A text column that is the same on every row (e.g. "Indicator Name") becomes the title.
  const constant = a.textCols.find(j => j !== labelCol && j !== codeCol && distinct(j) === 1 && str(a.body[0][j]).length > 3)

  // Metadata above the header ("Data Source", "Last Updated Date") and indicator notes elsewhere.
  const meta = new Map(s.data.slice(0, a.h).filter(r => str(r[0]) && str(r[1])).map(r => [norm(r[0]), r[1]]))
  const upd = meta.get("last updated date") ?? meta.get("fecha de actualizacion")
  const updated = upd instanceof Date ? upd.toISOString().slice(0, 10)
    : typeof upd === "number" && upd > 20000 ? new Date(Date.UTC(1899, 11, 30) + upd * 86400000).toISOString().slice(0, 10) : str(upd ?? null) || undefined
  const indicatorSheet = sheets.find(x => /indicator/i.test(x.sheet))
  const note = indicatorSheet ? str(indicatorSheet.data[1]?.[2] ?? null) || undefined : undefined

  // Aggregates: a "Metadata - Countries" style sheet where regions/groups have an empty Region.
  let aggregateCodes: Set<string> | null = null
  const metaSheet = sheets.find(x => x !== s && x.data[0]?.some(c => norm(c) === "region"))
  if (metaSheet && codeCol != null) {
    const hc = metaSheet.data[0].map(norm); const ci = hc.indexOf("country code"), ri = hc.indexOf("region")
    if (ci >= 0 && ri >= 0) aggregateCodes = new Set(metaSheet.data.slice(1).filter(r => str(r[ci]) && !str(r[ri])).map(r => str(r[ci])))
  }

  const columns = a.numericCols.map(j => a.head[j])
  const timeSeries = columns.filter(isYear).length >= Math.max(3, columns.length * 0.8)
  const rows: DataRow[] = a.body.map(r => {
    const code = codeCol != null ? str(r[codeCol]) || undefined : undefined
    return { label: str(r[labelCol]), code, aggregate: !!(code && aggregateCodes?.has(code)), values: a.numericCols.map(j => num(r[j])) }
  }).filter(r => r.label)

  // Drop year columns that are entirely empty at the end (World Bank often ships a blank latest year).
  let last = columns.length - 1
  while (last > 0 && rows.every(r => r.values[last] == null)) last--
  if (last < columns.length - 1) problems.push(`Se ignoraron ${columns.length - 1 - last} columna(s) sin datos al final (${columns.slice(last + 1).join(", ")}).`)

  return {
    dataset: {
      sheet: s.sheet,
      title: constant != null ? str(a.body[0][constant]) : s.sheet,
      source: str(meta.get("data source") ?? meta.get("fuente") ?? null) || undefined,
      updated, note,
      columns: columns.slice(0, last + 1), timeSeries,
      rows: rows.map(r => ({ ...r, values: r.values.slice(0, last + 1) })),
      aggregatesKnown: !!aggregateCodes,
    },
    problems,
  }
}

/** Latest non-empty value of a row, with its column. */
export function latest(row: DataRow, columns: string[]) {
  for (let i = row.values.length - 1; i >= 0; i--) if (row.values[i] != null) return { value: row.values[i]!, column: columns[i] }
  return null
}
