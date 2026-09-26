import type { Poll } from "./types"

/** Drafts made in /admin live only in this browser (localStorage) until they're added to the site's content. */
const KEY = "op:borradores:v1"
export type Draft = Poll & { draft: true; importedAt: string; fileName: string }

export function getDrafts(): Draft[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : [] } catch { return [] }
}
export function saveDraft(p: Poll, fileName: string): boolean {
  try {
    const d: Draft = { ...p, draft: true, importedAt: new Date().toISOString(), fileName }
    localStorage.setItem(KEY, JSON.stringify([d, ...getDrafts().filter(x => x.slug !== p.slug)]))
    return true
  } catch { return false }
}
export function removeDraft(slug: string) {
  try { localStorage.setItem(KEY, JSON.stringify(getDrafts().filter(x => x.slug !== slug))) } catch { /* storage unavailable */ }
}
export const isDraft = (p: Poll): p is Draft => (p as Draft).draft === true
