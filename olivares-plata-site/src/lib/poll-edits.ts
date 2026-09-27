import type { Block, Poll } from "@/content/types"

/** What the admin form can change on one chart: hide it, reword the question, rename answers. */
export type BlockEdit = { hidden?: boolean; question?: string; labels?: Record<string, string> }
export type PollEdits = Record<string, BlockEdit>   // by block id

export const MX_STATES = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua", "Ciudad de México",
  "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco", "Michoacán",
  "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa",
  "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
]

/** Answer and item names shown in a chart (the strings the form lets staff rename), in chart order. */
export function blockLabels(b: Block): string[] {
  const out: string[] = []
  const add = (s?: string) => { if (s && !out.includes(s)) out.push(s) }
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      if ((k === "label" || k === "name") && typeof x === "string") add(x)
      else if (["rows", "legend", "panels", "series"].includes(k)) walk(x)
    }
  }
  walk(b)
  return out
}

function relabel<T>(v: T, map: Record<string, string>): T {
  if (Array.isArray(v)) return v.map(x => relabel(x, map)) as T
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) =>
    [k, (k === "label" || k === "name") && typeof x === "string" && map[x]?.trim() ? map[x].trim() : relabel(x, map)])) as T
  return v
}

export function applyEdits(poll: Poll, edits: PollEdits): Poll {
  const sections = poll.sections
    .map(s => ({ ...s, blocks: s.blocks.filter(b => !edits[b.id]?.hidden).map(b => {
      const e = edits[b.id]; if (!e) return b
      const out = e.labels ? relabel(b, e.labels) : b
      return e.question?.trim() ? { ...out, question: e.question.trim(), pending: false } as Block : out
    }) }))
    .filter(s => s.blocks.length)
  const preview = poll.preview.map(r => {
    const e = Object.values(edits).find(x => x.labels?.[r.label]?.trim())
    return e ? { ...r, label: e.labels![r.label].trim() } : r
  })
  return { ...poll, sections, preview }
}
