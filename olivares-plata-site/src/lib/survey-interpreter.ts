/**
 * Survey microdata interpreter: works out what each column of a raw poll file means
 * before anything is drawn.
 *
 * Mexican polling houses deliver bases like BASE_TEL_SLP_SEP2026.xlsx: one row per interview,
 * questions as numeric codes (P1…P18, P5A–P5D), a weight (POND), a folio, the fieldwork date,
 * the municipality, classification variables at the end (SEXO, EDAD, E, F, G), sometimes
 * an open answer next to its coded version (P1 / P1_COD) and personal data (TELEFONO).
 * The file rarely carries labels, so the reading relies on column names, value patterns and
 * the file name, and says which parts are assumptions.
 *
 * Pure: no DOM, no SheetJS. Used by survey-import.ts (charts) and the /admin reading panel.
 */
import type { Cell, SheetIn } from "@/lib/survey-import"

/* ---------------- types ---------------- */

export type Role =
  | "id" | "pii" | "weight" | "date" | "constant" | "geo" | "age" | "demographic"
  | "open" | "coded-open" | "question" | "battery" | "ignored"

export type Code = { code: string; n: number; label?: string; missing?: boolean; inferred?: boolean }

export type ColumnReading = {
  index: number
  name: string
  role: Role
  reason: string
  codes?: Code[]           // question / battery / demographic / coded-open: every code with its count, in code order
  battery?: string         // stem shared by battery items (P5 for P5A…P5D)
  pairedWith?: string      // open ↔ coded-open partner
  question?: string        // question text from the «Preguntas» sheet
  section?: string
  type?: string            // «Tipo» from the «Preguntas» sheet
}

export type Hint = { field: string; value: string; from: string }

export type Reading = {
  sheet: string
  respondents: number
  columns: ColumnReading[]
  batteries: { stem: string; items: string[] }[]
  weight?: { column: string; sum: number; min: number; max: number; nEff: number; zero: number }
  fieldwork?: { from: string; to: string }
  hints: Hint[]            // inferred ficha fields: state, method, month, sample size…
  assumptions: string[]    // things the reader should confirm
  pending: string[]        // what is still missing before the page can be published
  repairedText: number     // cells whose accents were repaired (UTF-8 read as Latin-1)
  labelled: boolean        // an «Etiquetas» sheet supplied value labels
  summary: string
}

export type Codebook = Map<string, Map<string, string>>                    // column → code → label
export type QuestionPlan = Map<string, { question?: string; section?: string; type?: string; group?: string }>

/* ---------------- helpers ---------------- */

export const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase()
const str = (v: Cell) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? "" : String(v).trim())
const isNum = (v: Cell) => typeof v === "number" ? isFinite(v) : typeof v === "string" && /^-?\d+(?:[.,]\d+)?$/.test(v.trim())
const num = (v: Cell) => (typeof v === "number" ? v : Number(String(v).trim().replace(",", ".")))
const codeKey = (v: Cell) => (isNum(v) ? String(num(v)) : str(v))

/** "estÃ©" → "esté": UTF-8 bytes that were decoded as Latin-1 somewhere upstream. */
export function repairMojibake(s: string): string {
  if (!/[ÃÂ][\u0080-¿]/.test(s)) return s
  const codes = [...s].map(c => c.charCodeAt(0))
  if (codes.some(c => c > 255)) return s
  try { return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(codes)) } catch { return s }
}

const excelDate = (n: number) => new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10)
function toISO(v: Cell): string | null {
  if (v instanceof Date && !isNaN(+v)) return v.toISOString().slice(0, 10)
  if (typeof v === "number" && v > 30000 && v < 70000) return excelDate(Math.floor(v))
  const s = str(v)
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
  if (/^\d{5}$/.test(s)) return toISO(Number(s))
  return null
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
export const fieldworkText = (from: string, to: string) => {
  const d = (iso: string) => ({ d: +iso.slice(8, 10), m: MONTHS[+iso.slice(5, 7) - 1], y: iso.slice(0, 4) })
  const a = d(from), b = d(to)
  if (from === to) return `${a.d} de ${a.m} de ${a.y}`
  if (a.m === b.m && a.y === b.y) return `${a.d} al ${b.d} de ${b.m} de ${b.y}`
  return a.y === b.y ? `${a.d} de ${a.m} al ${b.d} de ${b.m} de ${b.y}` : `${a.d} de ${a.m} de ${a.y} al ${b.d} de ${b.m} de ${b.y}`
}

/* ---------------- name dictionaries ---------------- */

const PII = /^(tel|tel[_ ]?\w*|telefono\w*|celular|cel|movil|phone|whats\w*|e?mail|correo\w*|nombre\w*|name|apellido\w*|direccion|domicilio|calle|curp|rfc|clave[_ ]?elector|ine|ip)$/
const WEIGHT = /^(pond\w*|peso\w*|factor\w*|fe|fexp|weight\w*|wt|w)$/
const ID = /^(folio|id|idn|id_\w+|cuestionario|num|numero|no|registro|caso|entrevista)$/
const DATE = /^(fecha\w*|date|dia|f_levantamiento)$/
const GEO = /^(municipio|mpio|mun|localidad|loc|estado|entidad|edo|distrito\w*|df|dl|seccion\w*|region|alcaldia|colonia|cp|ageb|zona)$/
const AGE = /^(edad|age|anos)$/
const DEMO = /^(sexo|genero|sex|gender|edad_?r\w*|rango\w*|grupo_?edad|escolaridad|esc|estudios|ocupacion|ocup|ingreso\w*|nse|estado_?civil|edo_?civil|religion|hijos|jefe\w*)$/
const QUESTION = /^(p|q|preg|pregunta)[_ ]?\d+[a-z]?(?:[_ ]?\d+)?$/
const CODED = /^(.+?)[_ ]?(cod|codif\w*|c|rec|recod\w*)$/

/** Mexican state abbreviations used in file names (INE / common usage). */
const STATES: Record<string, string> = {
  ags: "Aguascalientes", bc: "Baja California", bcs: "Baja California Sur", camp: "Campeche", chis: "Chiapas",
  chih: "Chihuahua", cdmx: "Ciudad de México", df: "Ciudad de México", coah: "Coahuila", col: "Colima", dgo: "Durango",
  edomex: "Estado de México", mex: "Estado de México", gto: "Guanajuato", gro: "Guerrero", hgo: "Hidalgo", jal: "Jalisco",
  mich: "Michoacán", mor: "Morelos", nay: "Nayarit", nl: "Nuevo León", oax: "Oaxaca", pue: "Puebla", qro: "Querétaro",
  qroo: "Quintana Roo", slp: "San Luis Potosí", sin: "Sinaloa", son: "Sonora", tab: "Tabasco", tamps: "Tamaulipas",
  tams: "Tamaulipas", tlax: "Tlaxcala", ver: "Veracruz", yuc: "Yucatán", zac: "Zacatecas",
}
const MONTH_TOKENS: Record<string, number> = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, oct: 10, nov: 11, dic: 12 }
const METHOD_TOKENS: Record<string, string> = {
  tel: "Telefónica", telef: "Telefónica", telefonica: "Telefónica", ivr: "Telefónica automatizada (IVR)",
  viv: "Vivienda, cara a cara", vivienda: "Vivienda, cara a cara", cara: "Vivienda, cara a cara", domiciliaria: "Vivienda, cara a cara",
  online: "En línea", web: "En línea", linea: "En línea", redes: "En línea",
}

/** «BASE_TEL_SLP_SEP2026.xlsx» → method Telefónica, state San Luis Potosí, September 2026. */
export function fileNameHints(fileName: string): Hint[] {
  const base = fileName.replace(/^(?=[a-f]*\d)[0-9a-f]{8}-/i, "").replace(/\.[a-z0-9]+$/i, "")
  const tokens = norm(base).split(/[^a-z0-9]+/).filter(Boolean)
  const out: Hint[] = []
  const from = `nombre del archivo «${base}»`
  for (const t of tokens) {
    if (STATES[t] && !out.some(h => h.field === "Estado")) out.push({ field: "Estado", value: STATES[t], from })
    if (METHOD_TOKENS[t] && !out.some(h => h.field === "Método")) out.push({ field: "Método", value: METHOD_TOKENS[t], from })
    const m = t.match(/^([a-z]{3,4})(\d{2}|\d{4})$/)
    if (m && MONTH_TOKENS[m[1]] && !out.some(h => h.field === "Mes")) {
      const y = m[2].length === 2 ? `20${m[2]}` : m[2]
      out.push({ field: "Mes", value: `${y}-${String(MONTH_TOKENS[m[1]]).padStart(2, "0")}`, from })
    }
  }
  return out
}

/* ---------------- codebook and question plan (optional sheets) ---------------- */

export function readCodebook(sheet: SheetIn | undefined): Codebook {
  const book: Codebook = new Map()
  if (!sheet) return book
  const hi = sheet.data.findIndex(r => r.some(c => ["etiqueta", "label"].includes(norm(c))))
  if (hi < 0) return book
  const h = sheet.data[hi].map(norm)
  const ci = (...n: string[]) => h.findIndex(x => n.includes(x))
  const [cCol, cCode, cLab] = [ci("columna", "variable", "pregunta"), ci("codigo", "valor", "code", "value"), ci("etiqueta", "label")]
  let col = ""
  for (const r of sheet.data.slice(hi + 1)) {
    if (cCol >= 0 && str(r[cCol])) col = norm(r[cCol])          // carried down, as people type codebooks
    const code = codeKey(r[cCode] ?? null), lab = str(r[cLab] ?? null)
    if (!col || code === "" || !lab) continue
    if (!book.has(col)) book.set(col, new Map())
    book.get(col)!.set(code, lab)
  }
  return book
}

export function readQuestionPlan(sheet: SheetIn | undefined): QuestionPlan {
  const plan: QuestionPlan = new Map()
  if (!sheet?.data.length) return plan
  const h = sheet.data[0].map(norm)
  const ci = (...n: string[]) => h.findIndex(x => n.includes(x))
  const [cCol, cQ, cS, cT] = [ci("columna", "variable", "id"), ci("pregunta", "texto"), ci("seccion"), ci("tipo")]
  if (cCol < 0) return plan
  for (const r of sheet.data.slice(1)) {
    const c = norm(r[cCol]); if (!c) continue
    plan.set(c, { question: str(r[cQ] ?? null) || undefined, section: str(r[cS] ?? null) || undefined, type: norm(r[cT] ?? null) || undefined })
  }
  return plan
}

/* ---------------- labels from open answers ---------------- */

const STOP = new Set("de del la las los el en y a con por para que no se su sus mas muy hay son es un una lo al mi me como todo esta estan falta mucho mucha muchos poco nada tambien pero ya o".split(" "))
const cleanPhrase = (s: string) => norm(s).replace(/^(la|el|los|las|lo|que|pues|mmm|este)\s+/, "").replace(/[.,;:!¡¿?]+$/g, "").trim()
const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * A code's label from the verbatims coded under it: the most common answer when it is clearly
 * dominant (≥ 25% and ≥ 3 people), else the word most people used (≥ 35%). Otherwise none.
 */
export function labelFromVerbatims(texts: string[]): string | undefined {
  if (texts.length < 3) return undefined
  const phrases = new Map<string, { n: number; shown: string }>()
  const words = new Map<string, { n: number; shown: string }>()
  for (const t of texts) {
    const k = cleanPhrase(t); if (!k) continue
    const shown = t.trim().replace(/^(la|el|los|las|lo)\s+/i, "").replace(/[.,;:]+$/, "")
    const p = phrases.get(k) ?? { n: 0, shown }; p.n++; phrases.set(k, p)
    const seen = new Set<string>()
    t.split(/[^\p{L}]+/u).forEach(w => {
      const nw = norm(w); if (nw.length < 4 || STOP.has(nw) || seen.has(nw)) return
      seen.add(nw); const e = words.get(nw) ?? { n: 0, shown: w.toLowerCase() }; e.n++; words.set(nw, e)
    })
  }
  const [topP] = [...phrases.values()].sort((a, b) => b.n - a.n)
  if (topP && topP.n >= 3 && topP.n / texts.length >= 0.25 && topP.shown.length <= 40) return capFirst(topP.shown.toLowerCase())
  const [topW] = [...words.values()].sort((a, b) => b.n - a.n)
  if (topW && topW.n >= 3 && topW.n / texts.length >= 0.35) return capFirst(topW.shown)
  return undefined
}

/* ---------------- detection ---------------- */

/** Codes 88+ next to a small regular range are «No sabe / No contesta» (98, 99, 999…). */
function markMissing(codes: Code[]) {
  const nums = codes.filter(c => /^-?\d+$/.test(c.code)).map(c => +c.code)
  const regular = nums.filter(n => n > 0 && n < 88)
  const top = regular.length ? Math.max(...regular) : 0
  for (const c of codes) {
    const n = /^-?\d+$/.test(c.code) ? +c.code : NaN
    if ((n >= 88 && top <= 30 && n > top) || n < 0) c.missing = true
    else if (c.label && /^(no sabe|ns|nc|ns\/nc|no contest|no respond|no aplica|nsnc|n\/a)/.test(norm(c.label))) c.missing = true
  }
}

/** Find the sheet that holds one row per interview, if any. */
export function findMicrodataSheet(sheets: SheetIn[]): SheetIn | undefined {
  let best: { s: SheetIn; score: number } | undefined
  for (const s of sheets) {
    const head = (s.data[0] ?? []).map(norm)
    const rows = s.data.slice(1, 400).filter(r => r.some(c => str(c) !== ""))
    if (head.length < 5 || rows.length < 20) continue
    let coded = 0, questionNames = 0, hasIdOrWeight = false
    head.forEach((h, i) => {
      if (ID.test(h) || WEIGHT.test(h)) hasIdOrWeight = true
      if (QUESTION.test(h)) questionNames++
      const vals = rows.map(r => r[i]).filter(v => str(v) !== "")
      if (!vals.length || !vals.every(isNum)) return
      const set = new Set(vals.map(v => num(v)))
      if (set.size >= 2 && set.size <= 25 && [...set].every(n => Number.isInteger(n) && n >= -9 && n <= 999)) coded++
    })
    const score = coded + questionNames * 2
    if (hasIdOrWeight && coded >= 3 && (questionNames >= 3 || coded / head.length >= 0.5) && (!best || score > best.score)) best = { s, score }
  }
  return best?.s
}

/* ---------------- main ---------------- */

const fmt = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 2 })
/** Kish effective sample below 60% of the interviews = weights worth a warning. */
const nEffWarn = (n: number) => n * 0.6

export function interpret(sheet: SheetIn, opts: { fileName?: string; codebook?: Codebook; plan?: QuestionPlan } = {}): Reading {
  const codebook = opts.codebook ?? new Map(), plan = opts.plan ?? new Map()
  const head = (sheet.data[0] ?? []).map(c => str(c))
  const rows = sheet.data.slice(1).filter(r => r.some(c => str(c) !== ""))
  const N = rows.length
  const assumptions: string[] = []
  let repaired = 0

  // Repair accents once, in place, so every later step (and the charts) sees clean text.
  for (const r of rows) r.forEach((c, i) => { if (typeof c === "string") { const f = repairMojibake(c); if (f !== c) { r[i] = f; repaired++ } } })

  const cols: ColumnReading[] = head.map((name, index) => ({ index, name, role: "ignored", reason: "" }))
  const valuesOf = (i: number) => rows.map(r => r[i]).filter(v => str(v) !== "")
  const lastQuestion = Math.max(-1, ...head.map((h, i) => (QUESTION.test(norm(h)) ? i : -1)))

  for (const c of cols) {
    const n = norm(c.name), vals = valuesOf(c.index)
    const allNum = vals.length > 0 && vals.every(isNum)
    const distinct = new Set(vals.map(codeKey))
    const p = plan.get(n)
    if (p) { c.question = p.question; c.section = p.section; c.type = p.type }

    if (!vals.length) { c.role = "ignored"; c.reason = "Columna vacía."; continue }
    if (PII.test(n) || (allNum && vals.filter(v => Math.abs(num(v)) >= 1e9 && Math.abs(num(v)) < 1e11).length > vals.length * 0.8) || vals.some(v => /\S+@\S+\.\w+/.test(str(v)))) {
      c.role = "pii"; c.reason = `Datos personales (${vals.length.toLocaleString("es-MX")} valores parecidos a teléfonos, correos o nombres). No se usan ni se incluyen al publicar.`; continue
    }
    if (p?.type === "omitir") { c.role = "ignored"; c.reason = "Marcada «omitir» en la hoja Preguntas."; continue }
    if (WEIGHT.test(n) && allNum && vals.every(v => num(v) >= 0)) { c.role = "weight"; c.reason = "Ponderador: cada entrevista cuenta según su peso."; continue }
    if (ID.test(n) || (allNum && distinct.size === N && N > 30 && vals.every(v => Number.isInteger(num(v))) && !AGE.test(n))) {
      c.role = "id"; c.reason = distinct.size === N ? "Identificador: un valor distinto por entrevista." : "Identificador de la entrevista."; continue
    }
    if (DATE.test(n) || vals.every(v => v instanceof Date)) {
      if (vals.every(v => toISO(v))) { c.role = "date"; c.reason = "Fecha de la entrevista: da el periodo de levantamiento."; continue }
    }
    if (distinct.size === 1) { c.role = "constant"; c.reason = `Todas las filas valen «${[...distinct][0]}»: no distingue a nadie (p. ej. tipo de entrevista o filtro ya aplicado).`; continue }
    if (GEO.test(n)) { c.role = "geo"; c.reason = `Geografía: ${distinct.size} ${n.startsWith("mun") ? "municipios" : "lugares"} distintos.`; continue }
    if (AGE.test(n) && allNum && distinct.size > 15) { c.role = "age"; c.reason = "Edad en años: se agrupa en 18–29, 30–44, 45–59 y 60+ para el perfil de la muestra."; continue }

    const tally = new Map<string, number>()
    for (const v of vals) { const k = codeKey(v); tally.set(k, (tally.get(k) ?? 0) + 1) }
    const labels = codebook.get(n)
    const codes: Code[] = [...tally.entries()].map(([code, cnt]) => ({ code, n: cnt, label: labels?.get(code) }))
      .sort((a, b) => (isNum(a.code) && isNum(b.code) ? +a.code - +b.code : a.code.localeCompare(b.code, "es")))

    const hasCoded = head.some(h => { const m = norm(h).match(CODED); return !!m && m[1] === n && norm(h) !== n })
    if (!allNum && (distinct.size > Math.max(15, N * 0.1) || (hasCoded && distinct.size > 3))) { c.role = "open"; c.reason = `Respuesta abierta (texto libre, ${distinct.size} respuestas distintas). Se muestran ejemplos junto a su versión codificada.`; continue }
    if (DEMO.test(n) || p?.type === "perfil" || (c.index > lastQuestion && lastQuestion >= 0 && /^[a-z]{1,2}\d{0,2}$/.test(n) && !QUESTION.test(n))) {
      c.role = "demographic"; c.codes = codes; markMissing(codes)
      c.reason = DEMO.test(n) ? "Variable de clasificación (perfil de la muestra), no un resultado." : "Columna de clasificación al final del cuestionario (después de la última pregunta): va al perfil de la muestra."
      continue
    }
    if (distinct.size >= 2 && distinct.size <= 30) {
      c.role = "question"; c.codes = codes; markMissing(codes)
      c.reason = `${codes.filter(x => !x.missing).length} respuestas${codes.some(x => x.missing) ? " + No sabe/No contesta" : ""}.`
      continue
    }
    c.role = "ignored"; c.reason = allNum ? "Número continuo con muchos valores: no se grafica." : "Texto con demasiados valores distintos."
  }

  // Open answer ↔ coded version (P1 ↔ P1_COD).
  for (const c of cols) {
    const m = norm(c.name).match(CODED); if (!m || c.role !== "question") continue
    const open = cols.find(o => o.role === "open" && norm(o.name) === m[1])
    if (open) { c.role = "coded-open"; c.pairedWith = open.name; open.pairedWith = c.name; c.reason = `Versión codificada de la pregunta abierta ${open.name}: categorías ordenadas de mayor a menor.` }
  }

  // Coded open answers without a codebook: name each code after what people actually said.
  for (const c of cols) {
    if (c.role !== "coded-open" || !c.pairedWith || codebook.get(norm(c.name))) continue
    const oi = cols.find(o => o.name === c.pairedWith)!.index
    const named: string[] = []
    for (const k of c.codes!) {
      if (k.missing) continue
      const texts = rows.filter(r => codeKey(r[c.index]) === k.code).map(r => str(r[oi])).filter(Boolean)
      const label = labelFromVerbatims(texts)
      if (label) { k.label = label; k.inferred = true; named.push(`${k.code} = ${label}`) }
    }
    if (named.length) assumptions.push(`Categorías de ${c.name} deducidas de las respuestas textuales de ${c.pairedWith}: ${named.join(", ")}. Los códigos sin un tema claro quedan como «Opción N».`)
  }

  // Batteries: P5A, P5B, P5C… share a stem and a code set → one grouped chart.
  const stems = new Map<string, ColumnReading[]>()
  for (const c of cols) {
    if (c.role !== "question") continue
    const m = norm(c.name).match(/^(.*\d)[_ ]?([a-z])$/)
    if (m) stems.set(m[1], [...(stems.get(m[1]) ?? []), c])
  }
  const batteries: Reading["batteries"] = []
  for (const items of stems.values()) {
    if (items.length < 2) continue
    const sig = (c: ColumnReading) => c.codes!.filter(x => !x.missing).map(x => x.code).join(",")
    const same = items.filter(c => sig(c) === sig(items[0]) || c.codes!.length <= items[0].codes!.length + 1)
    if (same.length < 2) continue
    const stemName = items[0].name.replace(/[_ ]?[A-Za-z]$/, "")
    for (const c of same) { c.role = "battery"; c.battery = stemName; c.reason = `Reactivo de la batería ${stemName} (${same.map(x => x.name).join(", ")}): mismas opciones, se grafican juntos.` }
    batteries.push({ stem: stemName, items: same.map(x => x.name) })
  }

  // Weight
  let weight: Reading["weight"]
  const wc = cols.find(c => c.role === "weight")
  if (wc) {
    const w = rows.map(r => num(r[wc.index])).filter(x => isFinite(x))
    const sum = w.reduce((a, b) => a + b, 0), sq = w.reduce((a, b) => a + b * b, 0)
    weight = { column: wc.name, sum, min: Math.min(...w), max: Math.max(...w), nEff: sum * sum / sq, zero: w.filter(x => x === 0).length }
  }

  // Fieldwork dates
  let fieldwork: Reading["fieldwork"]
  const dc = cols.find(c => c.role === "date")
  if (dc) {
    const ds = rows.map(r => toISO(r[dc.index])).filter((x): x is string => !!x).sort()
    if (ds.length) fieldwork = { from: ds[0], to: ds[ds.length - 1] }
  }

  // Hints for the ficha
  const hints = fileNameHints(opts.fileName ?? "")
  hints.push({ field: "Tamaño de muestra", value: String(N), from: "número de filas" })
  if (fieldwork) hints.push({ field: "Fecha de levantamiento", value: fieldworkText(fieldwork.from, fieldwork.to), from: `columna ${dc!.name}` })
  const geo = cols.find(c => c.role === "geo")
  if (geo) hints.push({ field: "Cobertura", value: `${new Set(valuesOf(geo.index).map(str)).size} municipios`, from: `columna ${geo.name}` })

  // Assumptions to confirm
  const sexo = cols.find(c => /^(sexo|sex|genero|gender)$/.test(norm(c.name)))
  if (sexo?.codes && !codebook.get(norm(sexo.name)) && sexo.codes.map(x => x.code).join() === "1,2") {
    sexo.codes[0].label = "Hombre"; sexo.codes[1].label = "Mujer"
    assumptions.push(`${sexo.name}: se usó la convención del INEGI (1 = Hombre, 2 = Mujer).`)
  }
  if (weight?.zero) assumptions.push(`${weight.zero} ${weight.zero === 1 ? "entrevista tiene" : "entrevistas tienen"} ${weight.column} = 0: no cuentan en ningún porcentaje. ¿Es intencional (fuera de cuota) o un error del ponderador?`)
  if (weight && weight.nEff < nEffWarn(N)) assumptions.push(`El ponderador es muy desigual (de ${fmt(weight.min)} a ${fmt(weight.max)}): la muestra efectiva es de unas ${Math.round(weight.nEff)} entrevistas de ${N}, y el margen de error real es mayor que el de una muestra simple.`)
  const missingCols = cols.filter(c => c.codes?.some(x => x.missing && !x.label))
  if (missingCols.length) assumptions.push(`Los códigos ${[...new Set(missingCols.flatMap(c => c.codes!.filter(x => x.missing).map(x => x.code)))].join(", ")} se leyeron como «No sabe / No contesta» (${missingCols.map(c => c.name).join(", ")}).`)
  const tail = cols.filter(c => c.role === "demographic" && !DEMO.test(norm(c.name)))
  if (tail.length) assumptions.push(`${tail.map(c => c.name).join(", ")} están después de la última pregunta; se tomaron como datos de clasificación (escolaridad, ocupación, ingreso…), no como resultados.`)
  const fromName = hints.filter(h => h.from.startsWith("nombre"))
  if (fromName.length) assumptions.push(`Del nombre del archivo: ${fromName.map(h => `${h.field.toLowerCase()} ${h.field === "Mes" ? `${MONTHS[+h.value.slice(5) - 1]} ${h.value.slice(0, 4)}` : h.value}`).join(", ")}.`)
  for (const c of cols) if (c.role === "constant") assumptions.push(`${c.name} tiene el mismo valor en todas las filas; se ignora.`)

  // Still missing before publishing
  const charted = cols.filter(c => ["question", "battery", "coded-open"].includes(c.role))
  const noText = charted.filter(c => !c.question)
  const noLabels = charted.filter(c => c.codes?.some(x => !x.missing && !x.label))
  const pending: string[] = []
  if (noText.length) pending.push(`Texto de ${noText.length} ${noText.length === 1 ? "pregunta" : "preguntas"} (${noText.slice(0, 6).map(c => c.name).join(", ")}${noText.length > 6 ? "…" : ""}).`)
  if (noLabels.length) pending.push(`Etiquetas de respuesta de ${noLabels.length} ${noLabels.length === 1 ? "columna" : "columnas"}: hoy se ven códigos (1, 2, 3…).`)
  if (!hints.some(h => h.field === "Estado")) pending.push("Estado de la encuesta.")
  pending.push("Titular (la frase principal) y margen de error.")

  // One-sentence summary
  const state = hints.find(h => h.field === "Estado")?.value
  const method = hints.find(h => h.field === "Método")?.value
  const parts = [
    `${N.toLocaleString("es-MX")} entrevistas${method ? ` ${method.toLowerCase().startsWith("vivienda") ? "en vivienda" : method.toLowerCase().replace("telefónica", "telefónicas")}` : ""}`,
    geo ? `en ${new Set(valuesOf(geo.index).map(str)).size} municipios${state ? ` de ${state}` : ""}` : state ? `en ${state}` : "",
    fieldwork ? `levantadas ${fieldwork.from === fieldwork.to ? "el" : "del"} ${fieldworkText(fieldwork.from, fieldwork.to)}` : "",
    weight ? `ponderadas con ${weight.column}` : "sin ponderador",
  ].filter(Boolean)
  const q = charted.length - cols.filter(c => c.role === "battery").length + batteries.length
  const summary = `${parts.join(", ")}. ${q} preguntas para graficar${batteries.length ? ` (${batteries.length} ${batteries.length === 1 ? "batería" : "baterías"} de reactivos)` : ""}; ${cols.filter(c => ["demographic", "age"].includes(c.role)).length} variables de perfil.`

  return {
    sheet: sheet.sheet, respondents: N, columns: cols, batteries, weight, fieldwork, hints, assumptions, pending,
    repairedText: repaired, labelled: codebook.size > 0, summary: summary.charAt(0).toUpperCase() + summary.slice(1),
  }
}
