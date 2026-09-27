import type { LinkMeta } from "@/lib/link-meta"

/**
 * «Medios»: news articles and interviews that cite Olivares Plata.
 * Published items live in PRESS (added by the web team from the JSON exported in /admin).
 * Items added in /admin are kept in this browser until then, like survey drafts.
 */
export type PressItem = Required<Pick<LinkMeta, "url" | "title">> & Omit<LinkMeta, "url" | "title"> & {
  id: string
  kind: "articulo" | "entrevista"
  addedAt?: string
  draft?: boolean
}

export const PRESS: PressItem[] = [
  // Example of a published item (paste the JSON exported from /admin here):
  // { id: "oglobo-2025-02-25-atlasintel", kind: "articulo", url: "https://oglobo.globo.com/…", title: "…", description: "…",
  //   image: "https://…jpg", outlet: "O Globo", country: "BR", published: "2025-02-25" },
]

const KEY = "op:medios:v1"
export function getPressDrafts(): PressItem[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.map(x => ({ ...x, draft: true })) : [] } catch { return [] }
}
export function savePressDraft(p: PressItem): boolean {
  try { localStorage.setItem(KEY, JSON.stringify([{ ...p, draft: undefined }, ...getPressDrafts().filter(x => x.id !== p.id && x.url !== p.url).map(x => ({ ...x, draft: undefined }))])); return true }
  catch { return false }
}
export function removePressDraft(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify(getPressDrafts().filter(x => x.id !== id))) } catch { /* storage unavailable */ }
}
export const pressId = (m: { url: string; outlet?: string; published?: string }) => {
  const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  let h = 0; for (const c of m.url) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return [slug(m.outlet ?? "nota"), m.published, h.toString(36)].filter(Boolean).join("-")
}

/** Published + this browser's drafts, newest first; drafts replace a published item with the same URL. */
export function allPress(kind?: PressItem["kind"]): PressItem[] {
  const drafts = getPressDrafts()
  const list = [...drafts, ...PRESS.filter(p => !drafts.some(d => d.url === p.url))]
  return list.filter(p => !kind || p.kind === kind)
    .sort((a, b) => (b.published ?? b.addedAt ?? "").localeCompare(a.published ?? a.addedAt ?? ""))
}

export const COUNTRY_NAME: Record<string, string> = {
  MX: "México", BR: "Brasil", US: "Estados Unidos", ES: "España", AR: "Argentina", CO: "Colombia", CL: "Chile", PE: "Perú",
  UY: "Uruguay", EC: "Ecuador", VE: "Venezuela", GT: "Guatemala", GB: "Reino Unido", DE: "Alemania", FR: "Francia", IT: "Italia", PT: "Portugal",
}
