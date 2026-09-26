/**
 * General data tables (not poll templates): World Bank / INEGI / CONAPO style sheets.
 * Finds the header row, the label column, numeric columns and, when the columns are years,
 * treats the table as a time series. Pure function, like survey-import.
 */
import type { Cell, SheetIn } from "@/lib/survey-import"

export type DataRow = {
  label: string; code?: string; aggregate: boolean; values: (number | null)[]
  unit?: string; topic?: string; note?: string; org?: string   // indicator tables: what each row measures
}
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
  kind: "entities" | "indicators"   // rows are countries/states (one indicator) or indicators (one country)
  entity?: string            // the one country of an indicator table
  unit?: string              // the indicator's unit, from its name: «Population, total» → none, «(% of GDP)» → % of GDP
  reading: TableReading      // what the file was understood to be, for the admin panel
}
export type TableReading = { summary: string; groups: { title: string; note: string; items: { name: string; why: string }[] }[]; assumptions: string[] }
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
  let codeCol = textCols.find(j => a.body.every(r => /^[A-Z0-9]{2,5}$/.test(str(r[j])) || !str(r[j])))
  let labelCol = textCols.find(j => j !== codeCol) ?? textCols[0]
  // World Bank country files (API_MEX…): one country, one row per indicator. The indicator is the row label.
  const hIdx = (re: RegExp) => a.head.findIndex(x => re.test(norm(x)))
  const indName = hIdx(/^(indicator name|indicador|nombre del indicador|serie)$/), indCode = hIdx(/^(indicator code|clave del indicador|codigo del indicador)$/)
  const countryCol = hIdx(/^(country name|country|pais|entidad|estado|municipio)$/)
  const kind: Dataset["kind"] = indName >= 0 && distinct(indName) > 1 && countryCol >= 0 && distinct(countryCol) === 1 ? "indicators" : "entities"
  const entityCol = kind === "indicators" ? countryCol : undefined
  const entity = entityCol != null ? str(a.body[0][entityCol]) : undefined
  if (kind === "indicators") { labelCol = indName; codeCol = indCode >= 0 ? indCode : undefined }
  // A text column that is the same on every row (e.g. "Indicator Name") becomes the title.
  const constant = kind === "indicators" ? undefined : a.textCols.find(j => j !== labelCol && j !== codeCol && distinct(j) === 1 && str(a.body[0][j]).length > 3)

  // Metadata above the header ("Data Source", "Last Updated Date") and indicator notes elsewhere.
  const meta = new Map(s.data.slice(0, a.h).filter(r => str(r[0]) && str(r[1])).map(r => [norm(r[0]), r[1]]))
  const upd = meta.get("last updated date") ?? meta.get("fecha de actualizacion")
  const updated = upd instanceof Date ? upd.toISOString().slice(0, 10)
    : typeof upd === "number" && upd > 20000 ? new Date(Date.UTC(1899, 11, 30) + upd * 86400000).toISOString().slice(0, 10) : str(upd ?? null) || undefined
  const indicatorSheet = sheets.find(x => /indicator/i.test(x.sheet))
  const note = indicatorSheet ? str(indicatorSheet.data[1]?.[2] ?? null) || undefined : undefined
  // Indicator metadata sheet: definition and source of each indicator code.
  const notes = new Map<string, { note: string; org: string }>()
  if (indicatorSheet) {
    const hi = indicatorSheet.data[0].map(norm), c = hi.indexOf("indicator_code"), n = hi.indexOf("source_note"), o = hi.indexOf("source_organization")
    if (c >= 0) for (const r of indicatorSheet.data.slice(1)) notes.set(str(r[c]), { note: n >= 0 ? str(r[n]) : "", org: o >= 0 ? str(r[o]) : "" })
  }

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
    const label = str(r[labelCol])
    const extra = kind === "indicators" ? { unit: unitOf(label), topic: code ? topicOf(code) : undefined, note: notes.get(code ?? "")?.note, org: notes.get(code ?? "")?.org } : {}
    return { label, code, aggregate: kind === "entities" && !!(code && aggregateCodes?.has(code)), values: a.numericCols.map(j => num(r[j])), ...extra }
  }).filter(r => r.label)

  // Drop year columns that are entirely empty at the end (World Bank often ships a blank latest year).
  let last = columns.length - 1
  while (last > 0 && rows.every(r => r.values[last] == null)) last--
  if (last < columns.length - 1) problems.push(`Se ignoraron ${columns.length - 1 - last} columna(s) sin datos al final (${columns.slice(last + 1).join(", ")}).`)

  const title = kind === "indicators" ? `${entity}: ${rows.length.toLocaleString("es-MX")} indicadores` : constant != null ? str(a.body[0][constant]) : s.sheet
  const finalCols = columns.slice(0, last + 1)
  const finalRows = rows.map(r => ({ ...r, values: r.values.slice(0, last + 1) }))
  const reading = describeTable({ sheet: s.sheet, head: a.head, labelCol, codeCol, constant, entityCol, numericCols: a.numericCols, textCols: a.textCols, kind, entity, title,
    rows: finalRows, columns: finalCols, timeSeries, aggregates: aggregateCodes, dropped: columns.slice(last + 1), metaSheet: metaSheet?.sheet, indicatorSheet: indicatorSheet?.sheet, notes: notes.size })
  return {
    dataset: {
      sheet: s.sheet,
      title, kind, entity, unit: kind === "entities" ? unitOf(title) : undefined, reading,
      source: str(meta.get("data source") ?? meta.get("fuente") ?? null) || undefined,
      updated, note,
      columns: finalCols, timeSeries,
      rows: finalRows,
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

/** «GDP (current US$)» → «current US$»; «Population, total» → undefined. */
export function unitOf(name: string) { return name.match(/\(([^()]*)\)\s*$/)?.[1] }

/** World Development Indicators topic from the code prefix (SP.POP.TOTL → Población). */
const TOPICS: [RegExp, string][] = [
  [/^SP\./, "Población"], [/^SM\./, "Migración"], [/^SH\./, "Salud"], [/^SN\./, "Nutrición"], [/^SE\./, "Educación"], [/^SL\./, "Empleo"],
  [/^SI\./, "Pobreza y desigualdad"], [/^SG\./, "Género"], [/^NY\.|^NE\.|^NV\./, "Cuentas nacionales"], [/^FP\.|^PA\.|^PX\./, "Precios y tipo de cambio"],
  [/^BX\.|^BM\.|^BN\.|^BG\./, "Balanza de pagos"], [/^TX\.|^TM\.|^TG\./, "Comercio"], [/^DT\./, "Deuda externa"], [/^GC\./, "Finanzas públicas"],
  [/^FB\.|^FD\.|^FM\.|^FR\.|^FS\.|^CM\./, "Sector financiero"], [/^EG\.|^EP\./, "Energía"], [/^EN\.|^ER\.|^AG\.LND\.FRST/, "Medio ambiente"],
  [/^AG\./, "Agricultura"], [/^IC\.|^IE\.|^IP\.|^IQ\.|^IS\.|^IT\.|^LP\./, "Infraestructura y negocios"], [/^MS\./, "Gasto militar"],
  [/^DC\./, "Ayuda al desarrollo"], [/^FX\.|^FI\.|^GF/, "Sector financiero"], [/^TT\./, "Comercio"], [/^HD_|^HD\./, "Capital humano"],
  [/^GOV_WGI/, "Gobernanza"], [/^GD_WBL/, "Género"], [/^SH_/, "Salud"], [/^per_/i, "Protección social"],
  [/^VC\./, "Violencia"], [/^ST\./, "Turismo"], [/^GB\./, "Ciencia y tecnología"], [/^HD\./, "Capital humano"], [/^PER_/, "Protección social"],
]
export const topicOf = (code: string) => TOPICS.find(([re]) => re.test(code))?.[1] ?? "Otros"

type DescribeIn = {
  sheet: string; head: string[]; labelCol: number; codeCol?: number; constant?: number; entityCol?: number; numericCols: number[]; textCols: number[]
  kind: Dataset["kind"]; entity?: string; title: string; rows: DataRow[]; columns: string[]; timeSeries: boolean
  aggregates: Set<string> | null; dropped: string[]; metaSheet?: string; indicatorSheet?: string; notes: number
}

/** The «Cómo se entendió el archivo» content for a data table. */
function describeTable(d: DescribeIn): TableReading {
  const cols = d.columns, lastCol = cols.length - 1
  const withLast = d.rows.filter(r => r.values[lastCol] != null && !r.aggregate).length
  const real = d.rows.filter(r => !r.aggregate)
  const empty = real.filter(r => r.values.every(v => v == null)).length
  const negative = d.rows.some(r => r.values.some(v => v != null && v < 0))
  const range = d.timeSeries ? `${cols[0]}–${cols[lastCol]}` : `${cols.length} columnas numéricas`
  const summary = d.kind === "indicators"
    ? `${d.entity}: ${d.rows.length.toLocaleString("es-MX")} indicadores, ${range}. Cada fila es un indicador con su propia unidad, así que no se comparan entre sí: se elige uno y se ve su evolución y sus estadísticas.`
    : `${d.title}: ${real.length.toLocaleString("es-MX")} ${d.aggregates ? "países" : "filas"}${d.aggregates ? ` y ${d.rows.length - real.length} regiones o grupos` : ""}, ${range}.${d.timeSeries ? ` ${withLast} con dato en ${cols[lastCol]}.` : ""}`
  const other = d.textCols.filter(j => j !== d.labelCol && j !== d.codeCol && j !== d.constant && j !== d.entityCol)
  const groups: TableReading["groups"] = [
    { title: "Filas", note: d.kind === "indicators" ? "un indicador cada una" : "lo que se compara", items: [{ name: d.head[d.labelCol], why: d.kind === "indicators" ? "Nombre del indicador: etiqueta de cada fila." : "Etiqueta de cada fila." }, ...(d.codeCol != null ? [{ name: d.head[d.codeCol], why: d.kind === "indicators" ? "Clave del indicador: da el tema (SP = población, NY = cuentas nacionales…)." : "Código de cada fila (ISO, clave)." }] : [])] },
    { title: d.timeSeries ? "Años" : "Valores", note: d.timeSeries ? "serie de tiempo" : "columnas numéricas", items: [{ name: d.timeSeries ? `${cols[0]} … ${cols[lastCol]}` : cols.slice(0, 6).join(", ") + (cols.length > 6 ? "…" : ""), why: `${cols.length} columnas con números.` }] },
    { title: "Contexto", note: "título y metadatos", items: [
      ...(d.constant != null ? [{ name: d.head[d.constant], why: "Igual en todas las filas: es el título de la gráfica." }] : []),
      ...(d.entityCol != null ? [{ name: d.head[d.entityCol], why: `Un solo país en todas las filas (${d.entity}).` }] : []),
      ...(d.metaSheet && d.aggregates?.size ? [{ name: d.metaSheet, why: `Hoja de metadatos: ${d.aggregates?.size ?? 0} filas son regiones o grupos (Mundo, ingreso alto…).` }] : []),
      ...(d.indicatorSheet ? [{ name: d.indicatorSheet, why: d.notes > 1 ? `Definición y fuente de ${d.notes.toLocaleString("es-MX")} indicadores.` : "Definición y fuente del indicador." }] : []),
    ] },
    ...(other.length && d.kind === "entities" ? [{ title: "Sin usar", note: "texto", items: other.map(j => ({ name: d.head[j], why: "Texto adicional; no se grafica." })) }] : []),
  ].filter(g => g.items.length)
  const assumptions: string[] = []
  if (d.aggregates?.size) assumptions.push(`Regiones y grupos (${d.aggregates.size}) quedan fuera del ranking y de las estadísticas de distribución, salvo que marque «Incluir agregados».`)
  if (d.dropped.length) assumptions.push(`Se ignoraron columnas sin ningún dato al final: ${d.dropped.join(", ")}.`)
  const noun = (n: number) => d.kind === "indicators" ? (n === 1 ? "indicador" : "indicadores") : (n === 1 ? "fila" : "filas")
  if (empty) assumptions.push(`${empty} ${noun(empty)} no ${empty === 1 ? "tiene" : "tienen"} ningún dato.`)
  if (d.timeSeries && withLast < real.length) assumptions.push(d.kind === "indicators"
    ? `Solo ${withLast.toLocaleString("es-MX")} de ${real.length.toLocaleString("es-MX")} indicadores tienen dato en ${cols[lastCol]}; para los demás se usa su último año disponible.`
    : `En ${cols[lastCol]} ${real.length - withLast === 1 ? "falta el dato de 1 fila" : `faltan datos de ${real.length - withLast} filas`}; el ranking de ese año solo incluye las que tienen dato.`)
  if (negative) assumptions.push("Hay valores negativos (p. ej. migración neta: salen más de los que entran). Las gráficas marcan el cero.")
  if (d.kind === "indicators") assumptions.push("El tema de cada indicador se dedujo de su clave del Banco Mundial.")
  const u = unitOf(d.title); if (u) assumptions.push(`Unidad tomada del nombre del indicador: ${u}.`)
  return { summary, groups, assumptions }
}
