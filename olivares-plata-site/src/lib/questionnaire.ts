/**
 * Questionnaire (.docx) → the codebook of a raw base.
 *
 * Mexican phone and household questionnaires follow one layout: numbered questions (Word list
 * numbering, so question 7 is column P7), answer options as «1. Aprueba  2. Desaprueba  3. NS/NC»,
 * special codes in a legend «(8=Otro; 9=No sabe; 10=Nulo)», batteries as «a. La economía …» or
 * one line per person with its own answer box «I___I», lettered filter and classification
 * questions (B. FILTRO, D. SEXO, E. escolaridad…), and interviewer instructions in capitals.
 *
 * parseQuestionnaire() reads that layout; matchQuestionnaire() pairs every question with the
 * base's columns, checks the codes against the data, and returns labels, question wording,
 * sections and chart types for the importer, plus a report of what matched and what didn't.
 */
import type { DocxParagraph } from "@/lib/docx"
import { norm, type Codebook, type QuestionPlan, type Reading } from "@/lib/survey-interpreter"

export type QOption = { code: string; label: string; legend?: boolean }
export type QUnit = {
  key: string                // "7" for the 7th numbered question, "E" for a lettered one, "INTENTREV" for a named one
  kind: "numbered" | "letter" | "named"
  text: string               // question wording without interviewer instructions
  options: QOption[]
  items: string[]            // battery items (one answer each)
  open: boolean              // free text answer (ANOTAR)
  numeric: boolean           // number written down (edad, minutos)
  notes: string[]            // what the parser had to decide
}
export type Questionnaire = { title: string; units: QUnit[]; fileName: string; outlet?: string; method?: string }

const BOX = /I_+I/
const BOXES = /I_+(?:I_+)*I/g
const INSTR = /\((?:LEER[^)]*|NO LEER[^)]*|ANOTAR[^)]*|ROTAR[^)]*|RESPUESTA[^)]*|ESPONTÁNEA[^)]*|ESPONTANEA[^)]*|MOSTRAR[^)]*|UNA RESPUESTA[^)]*)\)/gi
const LEGEND = /\(\s*\d+\s*=[^)]*\)/g

function clean(s: string) {
  return s.replace(LEGEND, "").replace(INSTR, "").replace(BOXES, "").replace(/_{2,}/g, "").replace(/>>>.*$/g, "")
    .replace(/^[A-ZÁÉÍÓÚÑ]{3,}\s+(?=¿)/, "").replace(/\s+/g, " ").replace(/[\s:]+$/, "").trim()
}

/** «(8=Otro; 9=No sabe; 11=Ninguno, no votaría)» → codes. */
function legendCodes(s: string): QOption[] {
  const out: QOption[] = []
  for (const m of s.matchAll(LEGEND)) {
    const inner = m[0].slice(1, -1)
    for (const p of inner.matchAll(/(\d+)\s*=\s*(.+?)(?=\s*[;,]\s*\d+\s*=|$)/g)) out.push({ code: p[1], label: p[2].trim().replace(/[;,.]$/, ""), legend: true })
  }
  return out
}

/** «   1. Aprueba\t2. Desaprueba \t3. NS/NC» → options (also «1) Masculino»). */
function lineOptions(s: string): QOption[] {
  const t = s.replace(LEGEND, "").replace(/I_+I/g, "\t")
  const out: QOption[] = []
  for (const m of t.matchAll(/(?:^|[\t ])(\d{1,2})[.)]\s*([^\t]+?)(?=\t|\s{2,}|\s+\d{1,2}[.)]\s|$)/g)) {
    const label = m[2].replace(/>>>.*$/, "").replace(INSTR, "").trim()
    if (label && !/^_+$/.test(label)) out.push({ code: m[1], label })
  }
  return out
}

export function parseQuestionnaire(paras: DocxParagraph[], fileName = ""): Questionnaire {
  const units: QUnit[] = []
  let cur: QUnit | null = null
  let plain: { label: string; box: boolean }[] = []
  const title = paras.find(p => p.text.trim())?.text.trim().replace(/\s+/g, " ") ?? ""

  const close = () => {
    if (!cur) return
    const u = cur
    const listed = () => u.options.filter(o => !o.legend)
    // Lines under a question that aren't numbered options: battery items (each has its own answer box)
    // or an unnumbered list of options (only the last line has the box).
    const withBox = plain.filter(x => x.box).length
    if (plain.length && !listed().length) {
      if (withBox >= 2 || (plain.length > 1 && withBox === plain.length)) u.items.push(...plain.map(x => x.label))
      else if (plain.length >= 2) {
        u.options = [...plain.map((x, i) => ({ code: String(i + 1), label: x.label })), ...u.options]
        u.notes.push("opciones sin número: se numeraron 1, 2, 3… en el orden del cuestionario")
      }
    }
    // A legend code that repeats an option number («5=Otro» when option 5 is a candidate) is a typo:
    // special codes continue after the last option.
    const taken = new Set(listed().map(o => o.code))
    const legend = u.options.filter(o => o.legend)
    // A legend that starts on an option number («5=Otro; 6=Ninguno; 7=NS/NC» after 5 candidates) is a typo:
    // the whole block of low special codes moves to follow the options (6, 7, 8). 98/99-style codes stay.
    const low = legend.filter(o => +o.code < 88)
    if (low.some(o => taken.has(o.code))) {
      const shift = Math.max(...[...taken].map(Number)) + 1 - Math.min(...low.map(o => +o.code))
      for (const o of low) o.code = String(+o.code + shift)
      u.notes.push(`códigos especiales repetían números de opción; se tomaron como ${low.map(o => `${o.code}=${o.label}`).join(", ")}`)
    }
    units.push(u); cur = null; plain = []
  }

  // The list that numbers questions is the one whose paragraphs ask things («¿…?»); other lists are answer options.
  const asks = new Map<string, number>()
  for (const p of paras) if (p.list && p.list.level === 0 && /[¿?]/.test(p.text)) asks.set(p.list.id, (asks.get(p.list.id) ?? 0) + 1)
  const qList = [...asks.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]

  let ended = false
  for (const p of paras) {
    const raw = p.text.replace(/ /g, " ")
    const t = raw.trim()
    if (!t) continue
    if (/^MUCHAS GRACIAS/i.test(t)) { close(); ended = true; continue }
    const letter = t.match(/^([A-H])[.)]\s+(.+)/)
    const named = t.match(/^([A-ZÁÉÍÓÚÑ]{3,}[A-Z0-9_]*)\s*[:]\s*(.*)/) ?? (ended ? t.match(/^([A-ZÁÉÍÓÚÑ]{3,}[A-Z0-9_]*)\s+(.+)/) : null)
    const numberedQ = !!p.list && p.list.level === 0 && p.list.id === qList
    // Another Word list under a question: items with their own answer box are a battery; without, they're options.
    if (p.list && !numberedQ && cur) {
      if (BOX.test(t) && !cur.options.some(o => !o.legend)) plain.push({ label: clean(t), box: true })
      else cur.options.push({ code: String(p.list.n), label: clean(t) })
      continue
    }
    const isQuestionPara = numberedQ || letter || (named && (/[¿?]/.test(t) || ended))
    if (isQuestionPara) {
      close()
      const body = letter ? letter[2] : named && !numberedQ ? named[2] : t
      cur = {
        key: numberedQ && !letter ? String(p.list!.n) : letter ? letter[1] : named![1],
        kind: numberedQ && !letter ? "numbered" : letter ? "letter" : "named",
        text: clean(body.split("\n")[0]), options: [], items: [], notes: [],
        open: /\(ANOTAR\)|_{8,}/i.test(body) && !/ANOTAR DIRECTO|EN MINUTOS/i.test(body),
        numeric: /ANOTAR DIRECTO|EN MINUTOS|\bedad\b|cu[aá]ntos|hora de/i.test(body),
      }
      cur.options.push(...lineOptions(body.split("\n").slice(1).join("\t")))   // options on the same paragraph after a break
      cur.options.push(...legendCodes(body))
      if (/SEXO/i.test(body) && !cur.text.includes("¿")) cur.text = "Sexo"
      continue
    }
    if (!cur) continue
    const opts = lineOptions(raw)
    const legend = legendCodes(raw)
    if (opts.length) { cur.options.push(...opts); continue }
    if (legend.length) { cur.options.push(...legend); continue }
    const item = t.match(/^([a-z])[.)]\s+(.+)/)
    const label = clean(item ? item[2] : t)
    if (label && !/^[\s:|]*$/.test(label)) plain.push({ label, box: BOX.test(t) })
  }
  close()

  // Who the poll is for and how it was done, from the interviewer's introduction and the header.
  const all = paras.map(p => p.text).join("\n")
  const outletRaw = all.match(/para (?:el peri[oó]dico|el diario|la revista|el medio|el portal)\s+([A-ZÁÉÍÓÚÑ][^\n.,;]{1,40}?)(?=\s+sobre|[.,;\n])/i)?.[1]?.trim()
  const outlet = outletRaw ? outletRaw.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|El|Los|Las)\b(?!$)/g, (w, _a, i) => (i === 0 ? w : w.toLowerCase())) : undefined
  const method = /tipo:\s*telef|telef[oó]nica/i.test(all.slice(0, 600)) ? "Telefónica" : /vivienda|cara a cara|domicili/i.test(all.slice(0, 600)) ? "Vivienda, cara a cara" : /en l[ií]nea|online/i.test(all.slice(0, 600)) ? "En línea" : undefined

  // Options: legend codes sorted after listed ones, labels trimmed.
  for (const u of units) {
    u.options = [...new Map(u.options.map(o => [o.code, { ...o, label: o.label.replace(/\s+/g, " ").trim() }])).values()].sort((a, b) => +a.code - +b.code)
    if (u.open) u.options = []
  }
  return { title, units, fileName, outlet, method }
}

/* ---------------- matching to the base ---------------- */

export type MatchRow = { columns: string[]; unit: string; question: string; status: "ok" | "aviso" | "sin pareja"; detail: string }
export type QuestionnaireMatch = { codebook: Codebook; plan: QuestionPlan; rows: MatchRow[]; notes: string[]; matched: number; total: number }

const SECTION_RULES: [RegExp, string][] = [
  [/principal problema|problema m[aá]s importante/, "Agenda pública"],
  [/vot|candidat|partido|elecci|panista|priista|morenista|se unan/, "Preferencia electoral"],
  [/opini[oó]n acerca|opini[oó]n de las siguientes|imagen|conoce/, "Imagen de personajes"],
  [/aprueba|gobern|gobierno|camino|justifica|influye/, "Gobierno y evaluación"],
]
const sectionOf = (q: string) => SECTION_RULES.find(([re]) => re.test(norm(q)))?.[1] ?? "Otros temas"

/** Group the base's charted columns the way the questionnaire counts questions (a battery or an open+coded pair is one). */
function baseGroups(reading: Reading) {
  const groups: { key: string; cols: string[]; kind: "single" | "battery" | "open" }[] = []
  for (const c of reading.columns) {
    if (c.role === "battery") {
      const g = groups.find(x => x.kind === "battery" && x.key === c.battery); if (g) g.cols.push(c.name); else groups.push({ key: c.battery!, cols: [c.name], kind: "battery" })
    } else if (c.role === "open") groups.push({ key: c.name, cols: [c.name, ...(c.pairedWith ? [c.pairedWith] : [])], kind: "open" })
    else if (c.role === "question") groups.push({ key: c.name, cols: [c.name], kind: "single" })
  }
  return groups
}
const numberOf = (s: string) => s.match(/^(?:p|q|preg|pregunta)[_ ]?(\d+)/i)?.[1]

export function matchQuestionnaire(q: Questionnaire, reading: Reading): QuestionnaireMatch {
  const codebook: Codebook = new Map(), plan: QuestionPlan = new Map()
  const rows: MatchRow[] = [], notes: string[] = []
  const groups = baseGroups(reading)
  const numbered = q.units.filter(u => u.kind === "numbered")
  const col = (name: string) => reading.columns.find(c => norm(c.name) === norm(name))

  // Pair numbered questions with P-groups: by number when the base uses P1…Pn, else by order.
  const byNumber = groups.every(g => numberOf(g.key)) && numbered.length > 0
  const pairs: [QUnit, (typeof groups)[number]][] = []
  if (byNumber) for (const u of numbered) { const g = groups.find(x => numberOf(x.key) === u.key); if (g) pairs.push([u, g]) }
  else numbered.forEach((u, i) => { if (groups[i]) pairs.push([u, groups[i]]) })
  if (!byNumber && numbered.length !== groups.length) notes.push(`El cuestionario tiene ${numbered.length} preguntas numeradas y la base ${groups.length} grupos de columnas: se emparejaron en orden; revise la tabla.`)

  // Consecutive questions with the same wording (careos) become one chart.
  const careoKey = new Map<QUnit, string>()
  for (let i = 0; i < numbered.length; i++) {
    const a = numbered[i]; let j = i
    while (j + 1 < numbered.length && norm(numbered[j + 1].text) === norm(a.text) && a.options.length > 1) j++
    if (j > i) { for (let k = i; k <= j; k++) careoKey.set(numbered[k], `careo-${a.key}`); i = j }
  }

  const applyCodes = (column: string, u: QUnit, detail: string[]) => {
    const c = col(column); if (!c?.codes) return
    const dataCodes = c.codes.map(k => k.code)
    let opts = u.options
    // Data coded 1…k while the legend skips numbers (6=Otro, 7=Ninguno, 8=NS/NC after 3 options, data 1–6):
    // the base numbered the special codes right after the options.
    const listed = opts.filter(o => !/^(otro|ninguno|ns|nc|no sabe|no contest|nulo)/i.test(o.label))
    const special = opts.filter(o => !listed.includes(o))
    const contiguous = dataCodes.every((k, i) => +k === i + 1)
    if (special.length && contiguous && listed.length + special.length === dataCodes.length && dataCodes.some(k => !opts.some(o => o.code === k))) {
      opts = [...listed.map((o, i) => ({ ...o, code: String(i + 1) })), ...special.map((o, i) => ({ ...o, code: String(listed.length + i + 1) }))]
      detail.push(`códigos especiales renumerados según la base (${special.map((o, i) => `${listed.length + i + 1}=${o.label}`).join(", ")})`)
    }
    const book = new Map(opts.map(o => [o.code, o.label]))
    const unknown = dataCodes.filter(k => !book.has(k))
    if (unknown.length) detail.push(`código${unknown.length > 1 ? "s" : ""} ${unknown.join(", ")} en la base sin etiqueta en el cuestionario`)
    if (book.size) codebook.set(norm(column), book)
  }

  for (const [u, g] of pairs) {
    const detail: string[] = [...u.notes]
    const section = sectionOf(u.text)
    let status: MatchRow["status"] = "ok"
    if (g.kind === "battery") {
      plan.set(norm(g.key), { question: u.text, section, type: "batería" })
      if (u.items.length !== g.cols.length) { status = "aviso"; detail.push(`${u.items.length} reactivos en el cuestionario, ${g.cols.length} columnas en la base`) }
      g.cols.forEach((name, i) => { plan.set(norm(name), { question: u.items[i] ?? name, section, type: "batería" }); applyCodes(name, u, detail) })
    } else if (g.kind === "open") {
      if (!u.open) { status = "aviso"; detail.push("la base tiene texto libre y el cuestionario no dice «ANOTAR»") }
      for (const name of g.cols) plan.set(norm(name), { question: u.text, section: "Agenda pública", type: "abierta" })
    } else {
      if (u.items.length > 1) { status = "aviso"; detail.push(`el cuestionario tiene ${u.items.length} reactivos y la base una sola columna`) }
      const type = careoKey.get(u) ? "careos" : /nunca votar/i.test(u.text) ? "rechazo" : undefined
      plan.set(norm(g.cols[0]), { question: u.text, section, type, group: careoKey.get(u) })
      applyCodes(g.cols[0], u, detail)
    }
    if (detail.some(d => /sin etiqueta|reactivos|no dice|renumer|repet/.test(d))) status = "aviso"
    rows.push({ columns: g.cols, unit: `${u.key}`, question: u.text, status, detail: detail.join("; ") })
  }

  // Lettered and named questions: by column name (E, F, G, INTENTREV) or topic (SEXO, FILTRO, EDAD).
  for (const u of q.units.filter(x => x.kind !== "numbered")) {
    const n = norm(u.text)
    const target = col(u.key)?.name ?? (/sexo/.test(n) ? col("SEXO")?.name ?? col("GENERO")?.name : /filtro|credencial/.test(n) ? col("FILTRO")?.name : /edad/.test(n) ? col("EDAD")?.name : undefined)
    if (!target) { if (u.kind === "letter" && !/hora de|inicio|finaliza|duraci/i.test(n)) rows.push({ columns: [], unit: u.key, question: u.text, status: "sin pareja", detail: "no hay columna con ese nombre en la base" }); continue }
    const c = col(target)!
    const detail: string[] = []
    if (["demographic", "question"].includes(c.role)) { plan.set(norm(target), { question: u.text, section: "Perfil de la muestra", type: "perfil" }); applyCodes(target, u, detail) }
    rows.push({ columns: [target], unit: u.key, question: u.text, status: detail.some(d => /sin etiqueta/.test(d)) ? "aviso" : "ok", detail: detail.join("; ") || (c.role === "constant" ? "constante en la base; solo informa" : "") })
  }

  for (const g of groups) if (!pairs.some(([, x]) => x === g)) rows.push({ columns: g.cols, unit: "—", question: "", status: "sin pareja", detail: "la base tiene estas columnas pero el cuestionario no tiene la pregunta" })
  const matched = rows.filter(r => r.status !== "sin pareja").length
  return { codebook, plan, rows, notes, matched, total: rows.length }
}
