/**
 * "Understand the file before charting it."
 * Classifies every column (identifier, name, region, year, date, category, voter count,
 * turnout, party vote share, party seats, quality flag, measure) from its name in
 * Spanish/English/German, its values, and the party registry. Then decides what one row
 * means (e.g. "one municipality in one election") so the explorer offers charts that make sense.
 */
import type { Cell, SheetIn } from "@/lib/survey-import"
import { findParty, partyPart, type Party } from "@/content/parties"

export type Role =
  | "id" | "name" | "group" | "time" | "date" | "category"
  | "eligible" | "voters" | "valid" | "count" | "turnout"
  | "party-share" | "party-votes" | "party-seats" | "other-share"
  | "flag" | "measure" | "text" | "empty"

export const ROLE_LABEL: Record<Role, string> = {
  id: "Código / identificador", name: "Nombre (unidad)", group: "Región / agrupación", time: "Año", date: "Fecha",
  category: "Categoría", eligible: "Electores (lista nominal)", voters: "Votantes", valid: "Votos válidos", count: "Conteo",
  turnout: "Participación", "party-share": "Voto por partido (%)", "party-votes": "Votos por partido", "party-seats": "Escaños por partido",
  "other-share": "Otros partidos (%)", flag: "Control de calidad (se ignora)", measure: "Medida numérica", text: "Texto", empty: "Vacía",
}
export const CHARTABLE: Role[] = ["eligible", "voters", "valid", "count", "turnout", "party-share", "party-votes", "party-seats", "other-share", "measure"]

export type Column = {
  index: number; name: string; role: Role; party?: Party
  numeric: number; distinct: number; min?: number; max?: number; binary: boolean; fraction: boolean; filled: number
  reason: string
}
export type Schema = {
  sheet: string; headerRow: number; rows: Cell[][]; columns: Column[]
  kind: "electoral-panel" | "electoral" | "table"
  entity?: number; code?: number; group?: number; time?: number; date?: number; category?: number
  country?: string; entities: number; years: number[]
  summary: string
}

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim()
const str = (c: Cell) => (c instanceof Date ? c.toISOString().slice(0, 10) : c == null ? "" : String(c).trim())
export const numOf = (c: Cell): number | null => {
  if (typeof c === "number" && isFinite(c)) return c
  if (typeof c === "string" && c.trim()) { const n = Number(c.replace(/\s/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".")); return isFinite(n) ? n : null }
  if (typeof c === "boolean") return c ? 1 : 0
  return null
}
const has = (n: string, re: RegExp) => re.test(n)

const RE = {
  flag: /(^|\s)(replaced|flag|flags|imputed|imputado|imputada|missing|dummy)(\s|$)|with na(\s|$)/,
  id: /^(ags|gkz|ars|rs|id|folio|clave|cve|codigo|code|iso|iso3|inegi|ubigeo|fips|nuts|geo ?id|country code|state code)$|(\s|^)(id|code|codigo|clave|cve)$/,
  name: /(name|nombre|municipio|municipality|gemeinde|kommune|country name|pais|localidad|entity|distrito|seccion nombre|ags name|landkreis name|kreis name)/,
  group: /^(state|state name|estado|entidad|entidad federativa|land|bundesland|region|provincia|department|departamento|county|kreis|landkreis|circunscripcion)$/,
  time: /^(year|ano|anio|jahr|election year|wahljahr|periodo|ano electoral)$|(\s|^)(year|ano|jahr)$/,
  date: /(date|fecha|datum)/,
  eligible: /(eligible|electores|lista nominal|wahlberechtigt|registered|padron|inscritos)/,
  voters: /^(number voters|voters|votantes|wahler|waehler|votes cast|total votos|votos emitidos)$/,
  valid: /(valid votes|votos validos|gultig|gueltig|valid$)/,
  count: /(population|poblacion|votes|votos|total|count|cantidad|numero|anzahl)/,
  turnout: /(turnout|participacion|wahlbeteiligung|beteiligung)/,
}

export function understand(sheets: SheetIn[]): Schema | null {
  // Pick the sheet with the most numeric cells; header = first row with ≥3 labels followed by data.
  let best: { s: SheetIn; h: number; score: number } | null = null
  for (const s of sheets) {
    for (let i = 0; i < Math.min(40, s.data.length - 1); i++) {
      const filled = s.data[i].filter(c => str(c) !== "").length
      const nums = (s.data[i + 1] ?? []).filter(c => numOf(c) != null).length
      if (filled >= 3 && nums >= 2) { const score = nums * (s.data.length - i); if (!best || score > best.score) best = { s, h: i, score }; break }
    }
  }
  if (!best) return null
  const { s, h } = best
  const head = s.data[h].map(str)
  const rows = s.data.slice(h + 1).filter(r => r.some(c => str(c) !== ""))
  const sample = rows.length > 20000 ? rows.filter((_, i) => i % Math.ceil(rows.length / 20000) === 0) : rows

  const columns: Column[] = head.map((name, index) => {
    const vals = sample.map(r => r[index]).filter(c => str(c) !== "")
    const nums = vals.map(numOf).filter((v): v is number => v != null)
    const distinct = new Set(vals.map(str)).size
    const min = nums.length ? Math.min(...nums) : undefined, max = nums.length ? Math.max(...nums) : undefined
    const numeric = vals.length ? nums.length / vals.length : 0
    const binary = numeric > 0.95 && nums.every(v => v === 0 || v === 1)
    const fraction = numeric > 0.95 && min != null && min >= 0 && max! <= 1.0001 && !binary
    const dates = vals.filter(v => v instanceof Date).length / (vals.length || 1)
    const n = norm(name)
    const c: Column = { index, name, role: "measure", numeric, distinct, min, max, binary, fraction, filled: vals.length / (sample.length || 1), reason: "" }
    const set = (role: Role, reason: string) => { c.role = role; c.reason = reason; return c }

    if (!vals.length) return set("empty", "sin datos")
    if (RE.flag.test(n) && numeric > 0.9) return set("flag", "nombre de columna de control (p. ej. replaced_0_with_na_*)")
    if (/^(1[89]|20)\d{2}$/.test(name.trim()) && numeric > 0.5) return set("measure", "columna de un año (serie en columnas)")
    if (dates > 0.8 || (RE.date.test(n) && numeric < 0.5)) return set("date", "valores de fecha")
    if (RE.time.test(n) && numeric > 0.9 && min! >= 1800 && max! <= 2100) return set("time", "años entre 1800 y 2100")

    const pp = partyPart(name)
    const party = findParty(pp.base) ?? (pp.measure ? undefined : findParty(name))
    if (party && numeric > 0.9) {
      c.party = party
      if (party.generic) return set("other-share", `grupo «${party.short}»`)
      if (pp.measure === "seats") return set("party-seats", `escaños de ${party.short}`)
      if (fraction || (max! <= 100 && pp.measure !== "votes" && !Number.isInteger(max))) return set("party-share", `${party.short}: proporción de votos${fraction ? " (0–1)" : " (%)"}`)
      return set("party-votes", `votos de ${party.short}`)
    }
    if (numeric < 0.5) {
      if (RE.group.test(n)) return set("group", "región o estado")
      if (RE.name.test(n)) return set("name", "texto con nombres")
      if (RE.id.test(n)) return set("id", "código")
      return distinct <= 30 ? set("category", `texto con ${distinct} valores`) : set("text", "texto libre")
    }
    if (RE.id.test(n)) return set("id", "código numérico")
    if (RE.group.test(n)) return set("group", "clave de región")
    if (binary) return set("flag", "solo contiene 0 y 1")
    if (RE.turnout.test(n)) return set("turnout", fraction ? "participación (0–1)" : "participación")
    if (RE.eligible.test(n)) return set("eligible", "número de electores")
    if (RE.valid.test(n)) return set("valid", "votos válidos")
    if (RE.voters.test(n)) return set("voters", "número de votantes")
    if (RE.count.test(n)) return set("count", "conteo")
    return set("measure", fraction ? "proporción (0–1)" : "medida numérica")
  })

  const first = (role: Role) => columns.find(c => c.role === role)?.index
  const entity = first("name") ?? first("id")
  const shares = columns.filter(c => c.role === "party-share" || c.role === "party-votes")
  const time = first("time"), date = first("date")
  const entities = entity != null ? new Set(rows.map(r => str(r[entity]))).size : rows.length
  const repeats = entity != null && entities < rows.length * 0.9
  const kind: Schema["kind"] = shares.length >= 2 ? (repeats && (time != null || date != null) ? "electoral-panel" : "electoral") : "table"

  // Country: most common among recognised (non-generic) parties.
  const cc = new Map<string, number>()
  columns.forEach(c => { if (c.party && !c.party.generic) cc.set(c.party.country, (cc.get(c.party.country) ?? 0) + 1) })
  const country = [...cc.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const years = time != null ? [...new Set(rows.map(r => numOf(r[time])).filter((v): v is number => v != null))].sort((a, b) => a - b)
    : date != null ? [...new Set(rows.map(r => str(r[date]).slice(0, 4)).filter(Boolean).map(Number))].sort((a, b) => a - b) : []

  const COUNTRY: Record<string, string> = { DE: "Alemania", MX: "México", ES: "España", US: "Estados Unidos", GB: "Reino Unido", FR: "Francia", BR: "Brasil", AR: "Argentina", CO: "Colombia", CL: "Chile" }
  const group = first("group"), category = first("category")
  const groups = group != null ? new Set(rows.map(r => str(r[group]))).size : 0
  const cats = category != null ? [...new Set(rows.map(r => str(r[category])))].slice(0, 3) : []
  const flags = columns.filter(c => c.role === "flag").length
  const unit = entity != null ? norm(head[entity]).includes("ags") || /gemeinde|municip/.test(norm(head[entity])) ? "municipio" : "unidad" : "fila"
  const summary = kind === "table"
    ? `Tabla de ${rows.length.toLocaleString("es-MX")} filas y ${columns.length} columnas.${flags ? ` ${flags} columnas de control se ignoran.` : ""}`
    : `Resultados electorales${country ? ` · ${COUNTRY[country] ?? country}` : ""}${cats.length ? ` · ${cats.join(", ")}` : ""}. ` +
      `${rows.length.toLocaleString("es-MX")} filas: ${kind === "electoral-panel" ? `una por ${unit} y elección` : `una por ${unit}`} ` +
      `(${entities.toLocaleString("es-MX")} ${unit}s${groups ? `, ${groups} regiones` : ""}${years.length ? `, ${years[0]}–${years[years.length - 1]}` : ""}). ` +
      `Partidos: ${shares.map(c => c.party!.short).join(", ")}.${flags ? ` ${flags} columnas de control ignoradas.` : ""}`

  return { sheet: s.sheet, headerRow: h, rows, columns, kind, entity, code: first("id"), group, time, date, category, country, entities, years, summary }
}

/** Value of a share column as 0–100. */
export const pctOf = (col: Column, c: Cell) => { const v = numOf(c); return v == null ? null : col.fraction || (col.max ?? 0) <= 1.0001 ? v * 100 : v }
export const labelOf = (s: Schema, r: Cell[]) => str(s.entity != null ? r[s.entity] : r[0])
export const yearOf = (s: Schema, r: Cell[]) => s.time != null ? numOf(r[s.time]) : s.date != null ? Number(str(r[s.date]).slice(0, 4)) || null : null
export { str as cellText }
