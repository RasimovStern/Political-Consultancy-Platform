/**
 * Excel → Poll importer (Olivares Plata template v1).
 *
 * Pure function: takes the workbook's sheets as row arrays (from read-excel-file in the browser,
 * or its /node build in tests) and returns a Poll plus a validation report. Nothing is published.
 *
 * Two accepted formats (see public/plantilla-encuesta.xlsx):
 *  A) "Resultados": aggregated results, one row per answer option.
 *  B) "Datos": raw microdata, one row per respondent (optional "Ponderador" weight column);
 *     percentages are computed here. Optional "Preguntas" sheet says which columns to chart.
 * Both need a "Ficha" sheet (Campo | Valor).
 */
import type { Block, PartyKey, Poll, Row, Section, Topic } from "@/content/types"
import { date } from "@/lib/format"

export type Cell = string | number | boolean | Date | null | undefined
export type SheetIn = { sheet: string; data: Cell[][] }
export type Issue = { level: "error" | "warning"; where: string; message: string }
export type ImportResult = { poll: Poll | null; issues: Issue[]; stats: { questions: number; sections: number; format: "resultados" | "datos" | null; respondents?: number } }

/* ---------------- helpers ---------------- */

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase()
const text = (v: Cell) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? "" : String(v).trim())
const isBlankRow = (r: Cell[]) => r.every(c => text(c) === "")
const findSheet = (sheets: SheetIn[], ...names: string[]) => sheets.find(s => names.some(n => norm(s.sheet) === norm(n)))

function toNumber(v: Cell): number | null {
  if (typeof v === "number" && isFinite(v)) return v
  if (typeof v === "string") {
    const s = v.replace(/\s/g, "").replace("%", "").replace(",", ".")
    if (s === "") return null
    const n = Number(s)
    return isFinite(n) ? n : NaN
  }
  return null
}

function toISODate(v: Cell): string | null {
  if (v instanceof Date && !isNaN(+v)) return v.toISOString().slice(0, 10)
  const s = text(v)
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)            // dd/mm/aaaa (Mexican order)
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
  if (typeof v === "number" && v > 20000 && v < 80000) {          // Excel serial date
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return d.toISOString().slice(0, 10)
  }
  return null
}

const PARTY_ALIASES: Record<PartyKey, string[]> = {
  pan: ["pan", "accion nacional", "partido accion nacional"],
  pri: ["pri", "revolucionario institucional", "partido revolucionario institucional"],
  pvem: ["pvem", "verde", "partido verde", "partido verde ecologista de mexico"],
  pt: ["pt", "partido del trabajo"],
  mc: ["mc", "movimiento ciudadano"],
  morena: ["morena"],
  otro: ["otro", "otros", "otro partido"],
  nosabe: ["no sabe", "ns", "ns/nc", "no sabe/no contesto", "no contesto", "nsnc"],
  ninguno: ["ninguno", "ninguna", "nadie"],
}
export function partyOf(v: unknown): PartyKey | undefined {
  const n = norm(v); if (!n) return undefined
  return (Object.keys(PARTY_ALIASES) as PartyKey[]).find(k => PARTY_ALIASES[k].includes(n))
}
const REAL_PARTIES: PartyKey[] = ["pan", "pri", "pvem", "pt", "mc", "morena"]   // ballot order
const ballot = (p?: PartyKey) => (p && REAL_PARTIES.includes(p) ? REAL_PARTIES.indexOf(p) : 99)
const isNeutralLabel = (l: string) => ["nosabe", "ninguno", "otro"].includes(partyOf(l) ?? "")
const tailRank = (l: string) => ({ otro: 1, ninguno: 2, nosabe: 3 } as Record<string, number>)[partyOf(l) ?? ""] ?? 0

const slugify = (s: string) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/* ---------------- Ficha ---------------- */

const FICHA_FIELDS = [
  "Fecha de levantamiento", "Población objetivo", "Tamaño de muestra", "Margen de error",
  "Nivel de confianza", "Método", "Patrocinador", "Registro ante autoridad electoral",
] as const

function readFicha(sheet: SheetIn | undefined, issues: Issue[], overrides: Record<string, string>) {
  const map = new Map<string, Cell>()
  const applyOverrides = () => { for (const [k, v] of Object.entries(overrides)) if (v.trim()) map.set(norm(k), v.trim()) }
  if (!sheet) {
    if (!Object.values(overrides).some(v => v.trim()))
      issues.push({ level: "error", where: "Ficha", message: "Falta la hoja «Ficha» (Campo | Valor). En un CSV no hay hojas: llene Estado y Fecha en el formulario de abajo." })
    applyOverrides(); return map
  }
  for (const r of sheet.data) {
    const k = norm(r[0]); if (!k || k === "campo") continue
    map.set(k, r[1])
  }
  applyOverrides()
  return map
}
const get = (m: Map<string, Cell>, ...keys: string[]) => { for (const k of keys) { const v = m.get(norm(k)); if (v != null && text(v) !== "") return v } return undefined }

/* ---------------- Format A: Resultados ---------------- */

type RawOpt = { label: string; value: number | null; party?: PartyKey; panel: string; base?: string; pos?: number | null; neg?: number | null; ns?: number | null; line: number }
type RawQ = { id: string; section: string; question: string; type: string; opts: RawOpt[]; firstLine: number }

const COLS = {
  section: ["seccion", "sección"], id: ["id"], question: ["pregunta"], type: ["tipo", "tipo de grafica", "tipo de gráfica"],
  panel: ["panel", "grupo", "careo"], base: ["base"], option: ["opcion", "opción", "respuesta"], party: ["partido"],
  value: ["%", "porcentaje", "valor"], pos: ["positiva"], neg: ["negativa"], ns: ["ns/nc", "nsnc", "no sabe"],
}

function readResultados(sheet: SheetIn, issues: Issue[]): RawQ[] {
  const headerIdx = sheet.data.findIndex(r => r.some(c => norm(c) === "pregunta"))
  if (headerIdx < 0) { issues.push({ level: "error", where: "Resultados", message: "No encuentro la fila de encabezados (debe incluir la columna «Pregunta»)." }); return [] }
  const head = sheet.data[headerIdx].map(norm)
  const col = (k: keyof typeof COLS) => head.findIndex(h => COLS[k].map(norm).includes(h))
  const c = Object.fromEntries(Object.keys(COLS).map(k => [k, col(k as keyof typeof COLS)])) as Record<keyof typeof COLS, number>
  if (c.option < 0) issues.push({ level: "error", where: "Resultados", message: "Falta la columna «Opción»." })
  if (c.value < 0 && c.pos < 0) issues.push({ level: "error", where: "Resultados", message: "Falta la columna «%»." })
  if (c.option < 0) return []

  const qs: RawQ[] = []
  let cur: RawQ | null = null
  let lastSection = "Resultados"
  sheet.data.slice(headerIdx + 1).forEach((r, i) => {
    const line = headerIdx + 2 + i
    if (isBlankRow(r)) return
    const qText = c.question >= 0 ? text(r[c.question]) : ""
    const id = c.id >= 0 ? text(r[c.id]) : ""
    const sec = c.section >= 0 ? text(r[c.section]) : ""
    if (sec) lastSection = sec
    if (qText || (id && id !== cur?.id)) {
      cur = { id: id || `p${qs.length + 1}`, section: lastSection, question: qText || cur?.question || "", type: c.type >= 0 ? norm(r[c.type]) : "", opts: [], firstLine: line }
      qs.push(cur)
    }
    if (!cur) { issues.push({ level: "error", where: `Resultados fila ${line}`, message: "Hay una opción antes de la primera pregunta." }); return }
    const label = text(r[c.option])
    if (!label) { issues.push({ level: "warning", where: `Resultados fila ${line}`, message: "Fila sin «Opción»: se ignoró." }); return }
    const raw = c.value >= 0 ? toNumber(r[c.value]) : null
    if (Number.isNaN(raw)) issues.push({ level: "error", where: `Resultados fila ${line}`, message: `El valor «${text(r[c.value])}» no es un número.` })
    const partyCell = c.party >= 0 ? text(r[c.party]) : ""
    const party = partyCell ? partyOf(partyCell) : partyOf(label)
    if (partyCell && !party) issues.push({ level: "warning", where: `Resultados fila ${line}`, message: `Partido «${partyCell}» no reconocido: se usará color neutro.` })
    cur.opts.push({
      label, value: Number.isNaN(raw) ? null : raw, party, line,
      panel: c.panel >= 0 ? text(r[c.panel]) : "", base: c.base >= 0 ? text(r[c.base]) || undefined : undefined,
      pos: c.pos >= 0 ? toNumber(r[c.pos]) : null, neg: c.neg >= 0 ? toNumber(r[c.neg]) : null, ns: c.ns >= 0 ? toNumber(r[c.ns]) : null,
    })
  })
  return qs
}

/* ---------------- Format B: Datos (microdata) ---------------- */

const META_COLS = ["id", "folio", "ponderador", "peso", "factor", "factor de expansion", "fecha", "encuestador", "municipio", "seccion electoral", "latitud", "longitud"]

function readDatos(sheet: SheetIn, preguntas: SheetIn | undefined, issues: Issue[]): { qs: RawQ[]; respondents: number } {
  const head = (sheet.data[0] ?? []).map(text)
  const rows = sheet.data.slice(1).filter(r => !isBlankRow(r))
  const wIdx = head.findIndex(h => ["ponderador", "peso", "factor", "factor de expansion"].includes(norm(h)))
  if (wIdx < 0) issues.push({ level: "warning", where: "Datos", message: "Sin columna «Ponderador»: los porcentajes se calculan sin ponderar." })

  // Which columns become questions: the "Preguntas" sheet if present, else every non-meta column with ≤ 15 distinct answers.
  let plan: { col: number; question: string; section: string; type: string; id: string }[] = []
  if (preguntas) {
    const ph = preguntas.data[0].map(norm)
    const ci = (n: string[]) => ph.findIndex(h => n.includes(h))
    const [cCol, cQ, cS, cT] = [ci(["columna", "variable", "id"]), ci(["pregunta"]), ci(["seccion"]), ci(["tipo"])]
    for (const r of preguntas.data.slice(1)) {
      if (isBlankRow(r)) continue
      const name = text(r[cCol]); const col = head.findIndex(h => norm(h) === norm(name))
      if (col < 0) { issues.push({ level: "error", where: "Preguntas", message: `La columna «${name}» no existe en la hoja Datos.` }); continue }
      plan.push({ col, id: slugify(name) || `p${plan.length + 1}`, question: text(r[cQ]) || name, section: text(r[cS]) || "Resultados", type: norm(r[cT]) })
    }
  } else {
    head.forEach((h, col) => {
      if (col === wIdx || META_COLS.includes(norm(h))) return
      const distinct = new Set(rows.map(r => text(r[col])).filter(Boolean))
      if (distinct.size >= 2 && distinct.size <= 15) plan.push({ col, id: slugify(h) || `p${col}`, question: h, section: "Resultados", type: "" })
    })
  }

  let badWeights = 0
  const qs: RawQ[] = plan.map(p => {
    const tally = new Map<string, number>(); let total = 0
    for (const r of rows) {
      const ans = text(r[p.col]); if (!ans) continue
      let w = wIdx >= 0 ? toNumber(r[wIdx]) : 1
      if (w == null || Number.isNaN(w) || w < 0) { badWeights++; w = 1 }
      tally.set(ans, (tally.get(ans) ?? 0) + w); total += w
    }
    const opts: RawOpt[] = [...tally.entries()]
      .map(([label, w]) => ({ label, value: Math.round((w / total) * 1000) / 10, party: partyOf(label), panel: "", line: 0 }))
      // Real answers by size, then the fixed tail: Otro · Ninguno · No sabe (as in the Mexican press).
      .sort((a, b) => tailRank(a.label) - tailRank(b.label) || ballot(a.party) - ballot(b.party) || (b.value ?? 0) - (a.value ?? 0))
    return { id: p.id, section: p.section, question: p.question, type: p.type, opts, firstLine: 0 }
  })
  if (badWeights) issues.push({ level: "warning", where: "Datos", message: `${badWeights} ponderadores vacíos o inválidos se tomaron como 1.` })
  return { qs, respondents: rows.length }
}

/* ---------------- Chart choice ---------------- */

const TYPE_ALIASES: Record<string, Block["kind"]> = {
  partidos: "party-bars", "barras partidos": "party-bars", "partidos horizontal": "party-hbars", rechazo: "party-hbars",
  careos: "careos", careo: "careos", ranking: "rank", candidatos: "rank", opinion: "balance", imagen: "balance",
  dividido: "split", "si/no": "split", aprobacion: "split",
}

function toPct(opts: RawOpt[]) {
  // Excel "%" cells arrive as fractions (0.32). If every value is ≤ 1 and they sum to ~1, scale to 0–100.
  const vals = opts.map(o => o.value).filter((v): v is number => v != null)
  const frac = vals.length > 0 && vals.every(v => v <= 1) && Math.abs(vals.reduce((a, b) => a + b, 0) - 1) < 0.05
  return (v: number | null | undefined) => (v == null ? null : Math.round((frac ? v * 100 : v) * 10) / 10)
}

function buildBlock(q: RawQ, issues: Issue[]): Block | null {
  const where = q.firstLine ? `Pregunta «${q.question.slice(0, 50)}» (fila ${q.firstLine})` : `Pregunta «${q.question.slice(0, 50)}»`
  if (!q.opts.length) { issues.push({ level: "error", where, message: "No tiene opciones." }); return null }
  const scale = toPct(q.opts)
  const panels = [...new Set(q.opts.map(o => o.panel))]
  const hasOpinion = q.opts.some(o => o.pos != null || o.neg != null)
  const partyCount = q.opts.filter(o => o.party && REAL_PARTIES.includes(o.party)).length
  const forced = TYPE_ALIASES[q.type]
  const kind: Block["kind"] = forced ?? (
    hasOpinion ? "balance" :
    panels.length > 1 ? (partyCount > 0 ? "careos" : "rank") :
    partyCount >= 2 ? (q.opts.length <= 9 ? "party-bars" : "party-hbars") :
    q.opts.length <= 3 ? "split" : "rank")
  if (q.type && !forced && q.type !== "auto") issues.push({ level: "warning", where, message: `Tipo «${q.type}» no reconocido: se eligió «${kind}» automáticamente.` })

  const rowOf = (o: RawOpt): Row => ({ label: o.label, value: scale(o.value) ?? 0, party: o.party })
  const checkSum = (rows: Row[], label: string) => {
    const s = rows.reduce((a, r) => a + r.value, 0)
    if (Math.abs(s - 100) > 1.5) issues.push({ level: "warning", where, message: `${label}suma ${Math.round(s * 10) / 10}% (se esperaba ~100%).` })
    return s
  }
  const id = slugify(q.id) || "p"

  switch (kind) {
    case "balance": {
      const rows = q.opts.map(o => ({ name: o.label, pos: scale(o.pos) ?? 0, neg: scale(o.neg) ?? 0, nsnc: scale(o.ns) ?? 0 }))
      rows.forEach(r => { const s = r.pos + r.neg + r.nsnc; if (Math.abs(s - 100) > 1.5) issues.push({ level: "warning", where, message: `«${r.name}» suma ${s}%.` }) })
      return { kind, id, question: q.question, rows }
    }
    case "careos":
    case "rank": {
      const ps = panels.map(p => {
        const opts = q.opts.filter(o => o.panel === p)
        const rows = opts.map(rowOf); checkSum(rows, p ? `${p}: ` : "")
        return { title: p || "Todos", base: opts.find(o => o.base)?.base, rows }
      })
      return kind === "careos" ? { kind, id, question: q.question, panels: ps } : { kind, id, question: q.question, panels: ps }
    }
    case "party-bars":
    case "party-hbars": {
      const rows = q.opts.map(rowOf); checkSum(rows, "")
      return { kind, id, question: q.question, rows }
    }
    case "split": {
      const rows = q.opts.map(rowOf)
      const s = rows.reduce((a, r) => a + r.value, 0)
      let n = 0
      const tone = (r: Row): "a" | "b" | "neutral" => (isNeutralLabel(r.label) ? "neutral" : n++ === 0 ? "a" : "b")
      const bad = Math.abs(s - 100) > 1.5
      if (bad) issues.push({ level: "warning", where, message: `suma ${Math.round(s * 10) / 10}%: se mostrará como «Cifra por confirmar».` })
      return { kind, id, question: q.question, rows: rows.map(r => ({ ...r, tone: tone(r) })),
        flag: bad ? `Las respuestas suman ${Math.round(s * 10) / 10}%. No se dibuja la gráfica hasta confirmar las cifras.` : undefined }
    }
    default: return null   // "line"/"values" come from general data tables, not poll templates
  }
}

/* ---------------- main ---------------- */

/** True when the file looks like one of the poll templates (vs. a general data table). */
export function looksLikePoll(sheets: SheetIn[]) {
  if (findSheet(sheets, "Ficha", "Ficha técnica", "Resultados", "Preguntas", "Datos", "Microdatos")) return true
  return sheets.some(s => s.data.slice(0, 15).some(r => r.some(c => norm(c) === "pregunta") && r.some(c => ["opcion", "respuesta"].includes(norm(c)))))
}

/** `overrides`: Ficha fields typed in the admin form (used for CSV, or files without a Ficha sheet). */
export function importSurvey(sheets: SheetIn[], overrides: Record<string, string> = {}): ImportResult {
  const issues: Issue[] = []
  const ficha = readFicha(findSheet(sheets, "Ficha", "Ficha técnica"), issues, overrides)
  const res = findSheet(sheets, "Resultados") ?? sheets.find(s => s.data.slice(0, 15).some(r => r.some(c => norm(c) === "pregunta") && r.some(c => ["opcion", "respuesta"].includes(norm(c)))))
  const datos = findSheet(sheets, "Datos", "Microdatos", "Base")

  let qs: RawQ[] = []; let format: ImportResult["stats"]["format"] = null; let respondents: number | undefined
  if (res) { qs = readResultados(res, issues); format = "resultados" }
  else if (datos) { const d = readDatos(datos, findSheet(sheets, "Preguntas"), issues); qs = d.qs; respondents = d.respondents; format = "datos" }
  else issues.push({ level: "error", where: "Archivo", message: "Falta la hoja «Resultados» (resultados agregados) o «Datos» (una fila por entrevista)." })

  const state = text(get(ficha, "Estado") ?? "")
  const published = toISODate(get(ficha, "Fecha de publicación", "Fecha publicacion", "Fecha") ?? null)
  if (!state) issues.push({ level: "error", where: "Ficha", message: "Falta «Estado»." })
  if (!published) issues.push({ level: "error", where: "Ficha", message: "Falta «Fecha de publicación» o no es una fecha válida (use AAAA-MM-DD o dd/mm/aaaa)." })
  const topicRaw = norm(get(ficha, "Tema") ?? "electoral")
  const topic: Topic = topicRaw.startsWith("aprob") ? "Aprobación" : topicRaw.startsWith("agenda") ? "Agenda pública" : "Electoral"

  const blocks = qs.map(q => ({ q, b: buildBlock(q, issues) })).filter(x => x.b)
  const sections: Section[] = []
  for (const { q, b } of blocks) {
    let s = sections.find(x => x.title === q.section)
    if (!s) sections.push(s = { title: q.section, blocks: [] })
    // Keep block ids unique inside the page
    let id = b!.id, k = 2; while (sections.some(x => x.blocks.some(y => y.id === id))) id = `${b!.id}-${k++}`
    s.blocks.push({ ...b!, id })
  }

  const n = toNumber(get(ficha, "Tamaño de muestra", "Muestra", "n") ?? null)
  const fichaOut = FICHA_FIELDS.map(label => {
    const v = get(ficha, label)
    if (v == null) return { label }
    if (label === "Fecha de levantamiento") return { label, value: text(v) }
    if (label === "Tamaño de muestra" && typeof n === "number" && !Number.isNaN(n)) return { label, value: `${n.toLocaleString("es-MX")} entrevistas` }
    if (label === "Margen de error" || label === "Nivel de confianza") {
      const x = toNumber(v); return { label, value: x != null && !Number.isNaN(x) ? `${label === "Margen de error" ? "±" : ""}${(x <= 1 ? x * 100 : x).toLocaleString("es-MX")}%` : text(v) }
    }
    return { label, value: text(v) }
  })
  const missing = fichaOut.filter(f => !f.value).map(f => f.label)
  if (missing.length) issues.push({ level: "warning", where: "Ficha", message: `Campos vacíos (se mostrarán «Por confirmar»): ${missing.join(", ")}.` })
  if (format === "datos" && respondents && typeof n === "number" && Math.abs(n - respondents) > 0) {
    issues.push({ level: "warning", where: "Ficha", message: `«Tamaño de muestra» dice ${n} pero la hoja Datos tiene ${respondents} filas.` })
  }

  const errors = issues.some(i => i.level === "error")
  const title = text(get(ficha, "Título", "Titulo") ?? "") ||
    (state && published ? `Encuesta ${state} | ${cap(MONTHS[+published.slice(5, 7) - 1])} ${published.slice(0, 4)}` : "")
  const first = sections[0]?.blocks[0]
  const preview: Row[] = first && "rows" in first && first.kind !== "balance"
    ? [...(first.rows as Row[])].filter(r => !isNeutralLabel(r.label)).sort((a, b) => b.value - a.value).slice(0, 3)
    : []

  const poll: Poll | null = errors || !state || !published ? null : {
    slug: `${slugify(state)}-${MONTHS[+published.slice(5, 7) - 1]}-${published.slice(0, 4)}`,
    state, title, topic, published,
    headline: text(get(ficha, "Titular", "Hallazgo principal") ?? "") || "Resultados de la encuesta.",
    source: { outlet: text(get(ficha, "Fuente", "Medio") ?? "") || "Olivares Plata Consultores", detail: text(get(ficha, "Detalle de fuente", "Nota") ?? "") },
    ficha: [{ label: "Publicación", value: `${text(get(ficha, "Fuente", "Medio") ?? "") || "Olivares Plata Consultores"}, ${date(published)}` }, ...fichaOut],
    pdfUrl: text(get(ficha, "Informe PDF", "PDF") ?? "") || undefined,
    sections, preview,
  }
  return { poll, issues, stats: { questions: blocks.length, sections: sections.length, format, respondents } }
}
