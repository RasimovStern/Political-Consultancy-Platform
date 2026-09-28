/**
 * Excel → Poll importer (Olivares Plata template v1).
 *
 * Pure function: takes the workbook's sheets as row arrays (from read-excel-file in the browser,
 * or its /node build in tests) and returns a Poll plus a validation report. Nothing is published.
 *
 * Two accepted formats (templates in src/assets/templates/):
 *  A) "Resultados": aggregated results, one row per answer option.
 *  B) "Datos": raw microdata, one row per respondent (optional "Ponderador" weight column);
 *     percentages are computed here. Optional "Preguntas" sheet says which columns to chart.
 * Both need a "Ficha" sheet (Campo | Valor).
 */
import { PARTIES, type Block, type PartyKey, type Poll, type Row, type Section, type Topic } from "@/content/types"
import { date } from "@/lib/format"
import { matchQuestionnaire, type Questionnaire, type QuestionnaireMatch } from "@/lib/questionnaire"
import { fileNameHints, findMicrodataSheet, interpret, readCodebook, readQuestionPlan, type Code, type ColumnReading, type Reading } from "@/lib/survey-interpreter"

export type Cell = string | number | boolean | Date | null | undefined
export type SheetIn = { sheet: string; data: Cell[][] }
export type Issue = { level: "error" | "warning"; where: string; message: string }
export type ImportResult = {
  poll: Poll | null; issues: Issue[]
  stats: { questions: number; sections: number; format: "resultados" | "datos" | null; respondents?: number }
  reading?: Reading; match?: QuestionnaireMatch
  /** Values of the admin form fields as read from the file (Ficha sheet, file name, rows): the form starts from these. */
  fields: Record<string, string>
  /** Coded open answers: for each answer (by its label), a few real verbatims, so staff can name the codes in the form. */
  examples?: Record<string, Record<string, string[]>>
}

/** The fields of the admin form, in order. */
export const FORM_FIELDS = [
  "Estado", "Fecha de publicación", "Tema", "Título", "Titular", "Fuente",
  "Fecha de levantamiento", "Población objetivo", "Tamaño de muestra", "Margen de error",
  "Nivel de confianza", "Método", "Patrocinador", "Registro ante autoridad electoral", "Informe PDF",
] as const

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
  prd: ["prd", "partido de la revolucion democratica", "revolucion democratica"],
  pvem: ["pvem", "verde", "partido verde", "partido verde ecologista de mexico"],
  pt: ["pt", "partido del trabajo"],
  mc: ["mc", "movimiento ciudadano"],
  morena: ["morena"],
  otro: ["otro", "otros", "otro partido"],
  nosabe: ["no sabe", "ns", "ns/nc", "no sabe/no contesto", "no contesto", "nsnc"],
  ninguno: ["ninguno", "ninguna", "nadie"],
  nulo: ["nulo", "voto nulo", "anulado", "anularia"],
}
export function partyOf(v: unknown): PartyKey | undefined {
  const n = norm(v); if (!n) return undefined
  const keys = Object.keys(PARTY_ALIASES) as PartyKey[]
  // Exact name first; then a label that starts with one («Ninguno, no votaría», «No sabe / No contesta»).
  return keys.find(k => PARTY_ALIASES[k].includes(n)) ?? keys.find(k => PARTY_ALIASES[k].some(a => a.length >= 4 && n.startsWith(a) && /^[^a-z0-9]/.test(n.slice(a.length))))
}
const REAL_PARTIES: PartyKey[] = ["pan", "pri", "prd", "pvem", "pt", "mc", "morena"]   // ballot order
const ballot = (p?: PartyKey) => (p && REAL_PARTIES.includes(p) ? REAL_PARTIES.indexOf(p) : 99)
const isNeutralLabel = (l: string) => ["nosabe", "ninguno", "otro", "nulo"].includes(partyOf(l) ?? "")
const tailRank = (l: string) => ({ otro: 1, nulo: 2, ninguno: 3, nosabe: 4 } as Record<string, number>)[partyOf(l) ?? ""] ?? 0

const slugify = (s: string) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/* ---------------- Ficha ---------------- */

const FICHA_FIELDS = [
  "Fecha de levantamiento", "Población objetivo", "Tamaño de muestra", "Margen de error",
  "Nivel de confianza", "Método", "Patrocinador", "Registro ante autoridad electoral",
] as const

function readFicha(sheet: SheetIn | undefined, issues: Issue[], overrides: Record<string, string>, quiet = false) {
  const map = new Map<string, Cell>()
  const applyOverrides = () => { for (const [k, v] of Object.entries(overrides)) if (v.trim()) map.set(norm(k), v.trim()) }
  if (!sheet) {
    if (!quiet && !Object.values(overrides).some(v => v.trim()))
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
/*
 * The interpreter (survey-interpreter.ts) first says what every column is. Here each column
 * becomes a chart that fits it:
 *   battery (P5A–P5D)        → one stacked 100% row per item ("stack")
 *   ≤ 3 answers              → 100% split bar, in questionnaire order
 *   coded open answer        → bars by size, leader in gold, a few verbatim answers
 *   parties (labelled)       → party bars in ballot order (the Resultados path)
 *   other labelled answers   → bars by size, or in order when the labels form a scale
 *   unlabelled codes         → bars in questionnaire order, no "winner" colour
 *   SEXO, EDAD, E/F/G, MUN.  → «Perfil de la muestra», never mixed with the results
 * 98/99-style codes are «No sabe / No contesta»: grey and last.
 */

type Tally = { key: string; label: string; value: number; missing?: boolean; party?: PartyKey }
const POSITIVE = /^(positiv|aprueb|buen|mejor|de acuerdo|a favor|si\b|muy buena|buena)/
const NEGATIVE = /^(negativ|desaprueb|mal|peor|en desacuerdo|en contra|no\b|muy mala|mala)/
/** «Verónica Rodríguez Hernández, PAN-PRI» → name + first party of the coalition. */
function candidate(label: string): { name: string; party?: PartyKey } {
  const m = label.match(/^(.+?),\s*([^,]+)$/)
  if (m) { const p = partyOf(m[2].split(/\s*[-–/]\s*/)[0]); if (p) return { name: m[1].trim(), party: p } }
  return { name: label, party: partyOf(label) }
}
const SCALE_WORDS = /^(muy|algo|poco|nada|mucho|bastante|totalmente|de acuerdo|en desacuerdo|ni |mejor|peor|igual|bien|mal|buena|mala|regular|aprueba|desaprueba|siempre|casi|nunca|a veces|excelente|pesima)/

function weighted(rows: Cell[][], col: number, wIdx: number, codes: Code[], labelOf: (c: Code) => string): Tally[] {
  const acc = new Map<string, number>(); let total = 0
  for (const r of rows) {
    const k = typeof r[col] === "number" ? String(r[col]) : text(r[col]); if (!k) continue
    const n = Number(k.replace(",", ".")); const key = k !== "" && isFinite(n) && /^-?[\d.,]+$/.test(k) ? String(n) : k
    let w = wIdx >= 0 ? toNumber(r[wIdx]) : 1
    if (w == null || Number.isNaN(w) || w < 0) w = 1
    acc.set(key, (acc.get(key) ?? 0) + w); total += w
  }
  return codes.map(c => {
    const label = labelOf(c)
    return { key: c.code, label, value: total ? Math.round(((acc.get(c.code) ?? 0) / total) * 1000) / 10 : 0, missing: c.missing, party: partyOf(label) }
  })
}

function readDatos(sheet: SheetIn, sheets: SheetIn[], fileName: string, issues: Issue[], questionnaire?: Questionnaire): { blocks: { section: string; block: Block }[]; respondents: number; reading: Reading; match?: QuestionnaireMatch; examples: Record<string, Record<string, string[]>> } {
  const examples: Record<string, Record<string, string[]>> = {}
  const sheetBook = readCodebook(findSheet(sheets, "Etiquetas", "Codebook", "Catálogo", "Catalogo", "Códigos", "Codigos", "Libro de códigos"))
  const sheetPlan = readQuestionPlan(findSheet(sheets, "Preguntas"))
  // A questionnaire (.docx) supplies wording, labels and sections; sheets typed by staff win over it.
  let codebook = sheetBook, plan = sheetPlan, match: QuestionnaireMatch | undefined, repaired = 0
  if (questionnaire) {
    const pre = interpret(sheet, { fileName })
    repaired = pre.repairedText
    match = matchQuestionnaire(questionnaire, pre)
    codebook = new Map([...match.codebook, ...sheetBook]); plan = new Map([...match.plan, ...sheetPlan])
  }
  const reading = interpret(sheet, { fileName, codebook, plan })
  if (repaired) reading.repairedText = repaired
  const rows = sheet.data.slice(1).filter(r => !isBlankRow(r))
  const cols = reading.columns
  const wIdx = cols.find(c => c.role === "weight")?.index ?? -1
  if (wIdx < 0) issues.push({ level: "warning", where: "Datos", message: "Sin ponderador: los porcentajes se calculan sin ponderar." })
  const w = reading.weight
  if (w?.zero) issues.push({ level: "warning", where: "Ponderador", message: `${w.zero} ${w.zero === 1 ? "entrevista tiene" : "entrevistas tienen"} ${w.column} = 0 y no cuentan en ningún porcentaje. Confirme que es intencional.` })
  if (w && w.nEff < reading.respondents * 0.6) issues.push({ level: "warning", where: "Ponderador", message: `Los pesos van de ${w.min.toLocaleString("es-MX", { maximumFractionDigits: 2 })} a ${w.max.toLocaleString("es-MX", { maximumFractionDigits: 2 })}: la muestra efectiva es de unas ${Math.round(w.nEff)} de ${reading.respondents} entrevistas, así que el margen de error real es mayor.` })
  const pii = cols.filter(c => c.role === "pii")
  if (pii.length) issues.push({ level: "warning", where: "Datos personales", message: `${pii.map(c => c.name).join(", ")} ${pii.length === 1 ? "contiene" : "contienen"} datos personales. No se usan ni se incluyen en el JSON; bórrelos del archivo antes de compartirlo (LFPDPPP).` })
  if (reading.repairedText) issues.push({ level: "warning", where: "Datos", message: `Se corrigieron acentos en ${reading.repairedText} celdas («estÃ©» → «esté»): el archivo se guardó con otra codificación.` })

  const planned = (c: ColumnReading) => plan.size === 0 || plan.has(norm(c.name))
  const labelOf = (c: Code) => c.label ?? (c.missing ? "No sabe / No contesta" : /^-?\d+$/.test(c.code) ? `Opción ${c.code}` : c.code)
  const titleOf = (c: ColumnReading) => c.question || `Pregunta ${c.name}`
  const out: { section: string; block: Block }[] = []
  const seen = new Set<string>()

  for (const c of cols) {
    if (!planned(c) || seen.has(c.name)) continue
    const section = c.section || "Resultados"
    const pending = !c.question
    const id = slugify(c.name) || `p${c.index}`

    if (c.role === "battery") {
      const items = cols.filter(x => x.battery === c.battery && planned(x))
      items.forEach(x => seen.add(x.name))
      const codes = [...new Map(items.flatMap(x => x.codes!).map(k => [k.code, k])).values()]
        .sort((a, b) => Number(!!a.missing) - Number(!!b.missing) || (+a.code - +b.code || a.code.localeCompare(b.code)))
      const tallies = items.map(x => weighted(rows, x.index, wIdx, codes, labelOf))
      const stem = plan.get(norm(c.battery!))?.question
      const reg = codes.map((k, i) => ({ k, i, label: tallies[0][i].label })).filter(x => !x.k.missing)
      const pos = reg.find(x => POSITIVE.test(norm(x.label))), neg = reg.find(x => NEGATIVE.test(norm(x.label)))
      if (reg.length === 2 && pos && neg) {
        // Positive / negative with No sabe: the diverging chart, sorted by balance (like «opinión de personajes»).
        out.push({ section, block: {
          kind: "balance", id: slugify(c.battery!), question: stem || `Batería ${c.battery}`, posLabel: pos.label, negLabel: neg.label,
          rows: items.map((x, j) => ({ name: x.question || x.name, pos: tallies[j][pos.i].value, neg: tallies[j][neg.i].value,
            nsnc: Math.round(tallies[j].filter((_, i) => i !== pos.i && i !== neg.i).reduce((a, t) => a + t.value, 0) * 10) / 10 })),
        } })
        continue
      }
      out.push({ section, block: {
        kind: "stack", id: slugify(c.battery!), question: stem || `Batería ${c.battery} · ${items.length} reactivos (${items[0].name}–${items[items.length - 1].name.slice(c.battery!.length)})`,
        pending: !stem && items.every(x => !x.question),
        legend: codes.map((k, i) => ({ label: tallies[0][i].label, missing: k.missing })),
        rows: items.map((x, j) => ({ label: x.question || x.name, values: tallies[j].map(t => t.value) })),
      } })
      continue
    }
    if (c.role !== "question" && c.role !== "coded-open") continue
    seen.add(c.name)
    const t = weighted(rows, c.index, wIdx, c.codes!, labelOf)
    const regular = t.filter(x => !x.missing)
    const labelled = c.codes!.some(k => k.label && !k.inferred) || c.codes!.some(k => !/^-?\d+$/.test(k.code))
    const parties = regular.filter(x => x.party && REAL_PARTIES.includes(x.party)).length
    const forced = c.type ? TYPE_ALIASES[c.type] : undefined
    const tail = (a: Tally, b: Tally) => Number(!!a.missing) - Number(!!b.missing)

    if (c.type === "careos" && plan.get(norm(c.name))?.group) {
      // Head-to-head scenarios asked with the same wording: one chart, one panel per scenario, shared scale.
      const group = plan.get(norm(c.name))!.group
      const members = cols.filter(x => x.role === "question" && plan.get(norm(x.name))?.group === group)
      members.forEach(x => seen.add(x.name))
      const panels = members.map((x, i) => ({
        title: `Careo ${i + 1}`,
        rows: weighted(rows, x.index, wIdx, x.codes!, labelOf).map(t => { const { name, party } = candidate(t.label); return { label: name, value: t.value, party: t.missing ? party ?? "nosabe" : party } }),
      }))
      out.push({ section, block: { kind: "careos", id, question: titleOf(c), panels } })
      continue
    }
    if (forced === "party-bars" || forced === "party-hbars" || forced === "careos" || forced === "balance" || (!forced && labelled && parties >= 2)) {
      // Labelled party answers: reuse the aggregated-results path (ballot order, party colours).
      const opts: RawOpt[] = t.map(x => ({ label: x.missing && !x.party ? "No sabe" : x.party && REAL_PARTIES.includes(x.party) ? PARTIES[x.party].short : x.label, value: x.value, party: x.missing && !x.party ? "nosabe" : x.party, panel: "", line: 0 }))
        .sort((a, b) => tailRank(a.label) - tailRank(b.label) || ballot(a.party) - ballot(b.party) || (b.value ?? 0) - (a.value ?? 0))
      const b = buildBlock({ id, section, question: titleOf(c), type: c.type ?? "", opts, firstLine: 0 }, issues)
      if (b) out.push({ section, block: b })
      continue
    }
    if (forced === "split" || (!forced && regular.length <= 3 && c.role !== "coded-open")) {
      let k = 0
      const rowsOut = [...t].sort(tail).map(x => ({ label: x.label, value: x.value, party: x.party,
        tone: (x.missing || isNeutralLabel(x.label) ? "neutral" : (["a", "b", "c"] as const)[Math.min(2, k++)]) as "a" | "b" | "c" | "neutral" }))
      out.push({ section, block: { kind: "split", id, question: titleOf(c), rows: rowsOut, pending } })
      continue
    }
    const scale = labelled && regular.filter(x => SCALE_WORDS.test(norm(x.label))).length >= Math.ceil(regular.length / 2)
    const byValue = forced === "rank" || c.type === "abierta" || c.role === "coded-open" || (labelled && !scale && c.type !== "escala")
    // Otro / Ninguno / Nulo are answers but not contenders: grey and after the real options, as the press prints them.
    t.forEach(x => { if (!x.missing && labelled && isNeutralLabel(x.label)) x.missing = true })
    const ordered = byValue ? [...t].sort((a, b) => tail(a, b) || tailRank(a.label) - tailRank(b.label) || b.value - a.value) : [...t].sort(tail)
    let quotes: string[] | undefined
    if (c.role === "coded-open" && c.pairedWith) {
      // One quote per leading category, so the examples show the range of answers, not four ways to say «inseguridad».
      const oi = cols.find(x => x.name === c.pairedWith)!.index
      const keyOf = (v: Cell) => (typeof v === "number" ? String(v) : text(v))
      quotes = []
      for (const cat of ordered.filter(x => !x.missing)) {
        const code = t.find(x => x.label === cat.label)!.key
        const freq = new Map<string, number>()
        for (const r of rows) {
          if (keyOf(r[c.index]) !== code) continue
          const v = text(r[oi]); if (v.length >= 14 && v.length <= 110) freq.set(v, (freq.get(v) ?? 0) + 1)
        }
        const pick = [...freq.entries()].sort((a, b) => b[1] - a[1] || Math.abs(a[0].length - 45) - Math.abs(b[0].length - 45))[0]
        if (pick) quotes.push(pick[0].charAt(0).toUpperCase() + pick[0].slice(1))
        if (quotes.length === 4) break
      }
      // For the form: the most frequent verbatims behind each code, shown next to its name field (not used to name it).
      examples[id] = {}
      for (const cat of ordered.filter(x => !x.missing)) {
        const code = t.find(x => x.label === cat.label)!.key
        const freq = new Map<string, number>()
        for (const r of rows) { if (keyOf(r[c.index]) !== code) continue; const v = text(r[oi]); if (v) freq.set(v, (freq.get(v) ?? 0) + 1) }
        examples[id][cat.label] = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v]) => v)
      }
    }
    out.push({ section, block: { kind: "dist", id, question: titleOf(c), order: byValue ? "value" : "code",
      rows: ordered.map(x => ({ label: x.label, value: x.value, missing: x.missing })), quotes, pending } })
  }

  // Sample profile: one block with small panels.
  const panels: Extract<Block, { kind: "profile" }>["panels"] = []
  for (const c of cols) {
    if (plan.size && !planned(c) && c.role !== "age" && c.role !== "geo") continue
    if (c.role === "demographic") {
      const t = weighted(rows, c.index, wIdx, c.codes!, labelOf)
      panels.push({ title: c.question || (norm(c.name) === "sexo" ? "Sexo" : c.name), rows: t.map(x => ({ label: x.label, value: x.value, missing: x.missing })) })
    } else if (c.role === "age") {
      const bins = [["18–29", 0, 29], ["30–44", 30, 44], ["45–59", 45, 59], ["60 y más", 60, 200]] as const
      const acc = bins.map(() => 0); let total = 0
      for (const r of rows) {
        const a = toNumber(r[c.index]); if (a == null || Number.isNaN(a)) continue
        const w = wIdx >= 0 ? toNumber(r[wIdx]) ?? 1 : 1
        const i = bins.findIndex(([, lo, hi]) => a >= lo && a <= hi); if (i < 0) continue
        acc[i] += w; total += w
      }
      panels.push({ title: "Edad", rows: bins.map(([l], i) => ({ label: l, value: Math.round((acc[i] / total) * 1000) / 10 })) })
    } else if (c.role === "geo") {
      const acc = new Map<string, number>(); let total = 0
      for (const r of rows) { const v = text(r[c.index]); if (!v) continue; const w = wIdx >= 0 ? toNumber(r[wIdx]) ?? 1 : 1; acc.set(v, (acc.get(v) ?? 0) + w); total += w }
      const all = [...acc.entries()].sort((a, b) => b[1] - a[1])
      const top = all.slice(0, 6).map(([l, w]) => ({ label: titleCaseMx(l), value: Math.round((w / total) * 1000) / 10 }))
      const rest = all.slice(6).reduce((s, [, w]) => s + w, 0)
      if (rest) top.push({ label: `Otros ${all.length - 6} municipios`, value: Math.round((rest / total) * 1000) / 10 })
      panels.push({ title: "Municipio", rows: top, note: `${all.length} municipios en total` })
    }
  }
  if (panels.length) out.push({ section: "Perfil de la muestra", block: { kind: "profile", id: "perfil", question: `Perfil de la muestra${wIdx >= 0 ? " (ponderado)" : ""}`, panels } })
  return { blocks: out, respondents: rows.length, reading, match, examples }
}

/** «SAN LUIS POTOSI» → «San Luis Potosi» (accents are not guessed). */
const titleCaseMx = (s: string) => s === s.toUpperCase()
  ? s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los|Y)\b/g, w => w.toLowerCase())
  : s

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
      const tone = (r: Row): "a" | "b" | "c" | "neutral" => (isNeutralLabel(r.label) ? "neutral" : (["a", "b", "c"] as const)[Math.min(2, n++)])
      const bad = Math.abs(s - 100) > 1.5
      if (bad) issues.push({ level: "warning", where, message: `suma ${Math.round(s * 10) / 10}%: se mostrará como «Cifra por confirmar».` })
      return { kind, id, question: q.question, rows: rows.map(r => ({ ...r, tone: tone(r) })),
        flag: bad ? `Las respuestas suman ${Math.round(s * 10) / 10}%. No se dibuja la gráfica hasta confirmar las cifras.` : undefined }
    }
    default: return null
  }
}

/* ---------------- main ---------------- */

/** True when the file looks like one of the poll templates, or like raw interview data (vs. a general data table). */
export function looksLikePoll(sheets: SheetIn[]) {
  if (findSheet(sheets, "Ficha", "Ficha técnica", "Resultados", "Preguntas", "Datos", "Microdatos")) return true
  if (sheets.some(s => s.data.slice(0, 15).some(r => r.some(c => norm(c) === "pregunta") && r.some(c => ["opcion", "respuesta"].includes(norm(c)))))) return true
  return !!findMicrodataSheet(sheets)
}

/**
 * `overrides`: Ficha fields typed in the admin form (used for CSV, or files without a Ficha sheet).
 * `fileName`: raw bases often carry the method, state and month in their name (BASE_TEL_SLP_SEP2026).
 */
export function importSurvey(sheets: SheetIn[], overrides: Record<string, string> = {}, fileName = "", questionnaire?: Questionnaire): ImportResult {
  const issues: Issue[] = []
  const res = findSheet(sheets, "Resultados") ?? sheets.find(s => s.data.slice(0, 15).some(r => r.some(c => norm(c) === "pregunta") && r.some(c => ["opcion", "respuesta"].includes(norm(c)))))
  const datos = res ? undefined : findSheet(sheets, "Datos", "Microdatos", "Base") ?? findMicrodataSheet(sheets)
  const ficha = readFicha(findSheet(sheets, "Ficha", "Ficha técnica"), issues, overrides, !!datos)

  let qs: RawQ[] = []; let format: ImportResult["stats"]["format"] = null; let respondents: number | undefined
  let direct: { section: string; block: Block }[] = []; let reading: Reading | undefined; let match: QuestionnaireMatch | undefined
  let examples: ImportResult["examples"]
  if (res) { qs = readResultados(res, issues); format = "resultados" }
  else if (datos) {
    const d = readDatos(datos, sheets, fileName, issues, questionnaire)
    direct = d.blocks; respondents = d.respondents; reading = d.reading; format = "datos"; match = d.match; examples = d.examples
    if (match) {
      const warn = match.rows.filter(r => r.status !== "ok")
      issues.push({ level: "warning", where: "Cuestionario", message: `«${questionnaire!.fileName || questionnaire!.title}»: ${match.matched} de ${match.total} preguntas emparejadas con la base${warn.length ? `; ${warn.length} con avisos: ${warn.map(r => r.columns.join("/") || r.unit).join(", ")}` : ""}.` })
    }
    // Fill ficha fields the file itself answers (row count, fieldwork dates, file-name hints); never overwrite typed ones.
    const put = (k: string, v: string | undefined, _from: string) => { if (v && get(ficha, k) == null) ficha.set(norm(k), v) }
    const hint = (f: string) => reading!.hints.find(h => h.field === f)
    const qHints = questionnaire ? fileNameHints(questionnaire.title) : []
    const qh = (f: string) => qHints.find(h => h.field === f)?.value
    put("Estado", hint("Estado")?.value ?? qh("Estado"), hint("Estado")?.from ?? "título del cuestionario")
    if (questionnaire?.outlet) put("Fuente", questionnaire.outlet, "introducción del cuestionario")
    put("Método", hint("Método")?.value ?? questionnaire?.method, hint("Método")?.from ?? "encabezado del cuestionario")
    put("Tamaño de muestra", String(respondents), "filas del archivo")
    put("Fecha de levantamiento", hint("Fecha de levantamiento")?.value, hint("Fecha de levantamiento")?.from ?? "")
    const month = hint("Mes")?.value
    put("Fecha de publicación", reading.fieldwork?.to ?? (month ? `${month}-01` : undefined), reading.fieldwork ? "último día de levantamiento; cámbiela por la fecha real de publicación" : hint("Mes")?.from ?? "")
  }
  else issues.push({ level: "error", where: "Archivo", message: "Falta la hoja «Resultados» (resultados agregados) o «Datos» (una fila por entrevista)." })

  const state = text(get(ficha, "Estado") ?? "")
  const published = toISODate(get(ficha, "Fecha de publicación", "Fecha publicacion", "Fecha") ?? null)
  if (!state) issues.push({ level: "error", where: "Ficha", message: "Falta «Estado»." })
  if (!published) issues.push({ level: "error", where: "Ficha", message: "Falta «Fecha de publicación» o no es una fecha válida (use AAAA-MM-DD o dd/mm/aaaa)." })
  const topicRaw = norm(get(ficha, "Tema") ?? "electoral")
  const topic: Topic = topicRaw.startsWith("aprob") ? "Aprobación" : topicRaw.startsWith("agenda") ? "Agenda pública" : "Electoral"

  const blocks = [...qs.map(q => ({ section: q.section, b: buildBlock(q, issues) })).filter(x => x.b), ...direct.map(d => ({ section: d.section, b: d.block as Block | null }))]
  const sections: Section[] = []
  for (const { section, b } of blocks) {
    let s = sections.find(x => x.title === section)
    if (!s) sections.push(s = { title: section, blocks: [] })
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
  if (format === "datos" && respondents && typeof n === "number" && Math.abs(n - respondents) > 0) {
    issues.push({ level: "warning", where: "Ficha", message: `«Tamaño de muestra» dice ${n} pero la hoja Datos tiene ${respondents} filas.` })
  }

  const errors = issues.some(i => i.level === "error")
  const title = text(get(ficha, "Título", "Titulo") ?? "") ||
    (state && published ? `Encuesta ${state} | ${cap(MONTHS[+published.slice(5, 7) - 1])} ${published.slice(0, 4)}` : "")
  const first = sections.flatMap(s => s.blocks).find(b => ["party-bars", "party-hbars", "split", "dist"].includes(b.kind))
  const preview: Row[] = first && "rows" in first
    ? [...(first.rows as (Row & { missing?: boolean })[])].filter(r => !r.missing && !isNeutralLabel(r.label)).sort((a, b) => b.value - a.value).slice(0, 3).map(({ label, value, party }) => ({ label, value, party }))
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
  const fields: Record<string, string> = Object.fromEntries(FORM_FIELDS.map(k => [k, text(get(ficha, k) ?? "")]))
  fields["Fecha de publicación"] = published ?? fields["Fecha de publicación"]
  fields["Tema"] = topic
  return { poll, issues, stats: { questions: blocks.filter(x => x.b!.kind !== "profile").length, sections: sections.length, format, respondents }, reading, match, fields, examples }
}
