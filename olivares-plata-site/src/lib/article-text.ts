/**
 * Article body → plain paragraphs, and an extractive summary of them.
 * No AI and no network: runs on the server endpoint (and in tests).
 *
 * Extraction order: JSON-LD `articleBody` → the element marked as the article body
 * (itemprop, <article>, common CMS classes) → every long <p> on the page.
 * Boilerplate lines ("Leia também", "Publicidad", "Suscríbete"…) are dropped.
 */
import { decode } from "./link-meta"   // relative: this file also runs in the server functions

const BOILER = /^(leia (também|mais)|lea (también|más)|lee también|te puede interesar|también te puede|publicidade|publicidad|anúncio|suscr[ií]bete|assine|newsletter|siga (o|a) |sigue(nos)? en|compartir|comparte|foto:|imagem:|imagen:|crédito|©|copyright|todos los derechos|all rights reserved|clique aqui|haz clic|click here|\(?reuters\)?$|\(?afp\)?$)/i
const NOISE_TAGS = /<(script|style|noscript|svg|nav|header|footer|aside|form|figure|figcaption|iframe|template|button|select)\b[\s\S]*?<\/\1>/gi
const BODY_MARKERS = [
  /<[^>]+itemprop=["']articleBody["'][^>]*>/i,
  /<article\b[^>]*>/i,
  /<[^>]+class=["'][^"']*(content-text|article-body|article__body|articleBody|story-body|entry-content|post-content|nota-cuerpo|cuerpo-nota|body-nota|td-post-content|mc-body|c-article__body|news-body|texto-nota)[^"']*["'][^>]*>/i,
]

const text = (html: string) => decode(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "))
const paras = (html: string) => [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => text(m[1]))
const keep = (p: string) => p.length >= 60 && !BOILER.test(p) && /[.!?…"»”)]$/.test(p) && (p.match(/\s/g)?.length ?? 0) >= 8

export type Article = { paragraphs: string[]; h1?: string; image?: string; words: number }

export function extractArticle(html: string, baseUrl: string): Article {
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
  let paragraphs: string[] = []

  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const body = m[1].match(/"articleBody"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1]
    if (body) { try { paragraphs = (JSON.parse(`"${body}"`) as string).split(/\n+|(?<=[.!?])\s{2,}/).map(s => decode(s)).filter(keep) } catch { /* ignore */ } }
    if (paragraphs.length >= 2) break
  }

  const clean = html.replace(NOISE_TAGS, " ")
  if (paragraphs.length < 2) {
    for (const re of BODY_MARKERS) {
      const i = clean.search(re); if (i < 0) continue
      const ps = paras(clean.slice(i, i + 300_000)).filter(keep)
      if (ps.length >= 2) { paragraphs = ps; break }
    }
  }
  if (paragraphs.length < 2) paragraphs = paras(clean).filter(keep)
  paragraphs = [...new Set(paragraphs)].slice(0, 60)

  // First reasonably large image inside the body (for pages without og:image).
  let image: string | undefined
  const bodyStart = BODY_MARKERS.map(re => html.search(re)).filter(i => i >= 0).sort((a, b) => a - b)[0] ?? html.search(/<body\b/i)
  for (const m of html.slice(Math.max(0, bodyStart)).matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0]
    const src = tag.match(/\b(?:data-src|data-original|src)=["']([^"']+)["']/i)?.[1]
    const w = Number(tag.match(/\bwidth=["']?(\d+)/i)?.[1] ?? 0)
    if (!src || src.startsWith("data:") || /(logo|icon|avatar|sprite|pixel|blank|placeholder|\.svg|\.gif)/i.test(src) || (w && w < 300)) continue
    try { image = new URL(decode(src), baseUrl).href; break } catch { /* next */ }
  }
  return { paragraphs, h1: h1 ? text(h1) : undefined, image, words: paragraphs.join(" ").split(/\s+/).length }
}

/* ---------------- Extractive summary ---------------- */

const STOP = new Set(("a al algo algunos ante antes como con contra cual cuando de del desde donde dos e el ella ellas ellos en entre era es esa ese eso esta este esto estos fue fueron ha han hasta hay la las le les lo los mas más me mi muy no nos o otra otro para pero por porque que qué se ser si sí sin sobre su sus también tiene todo tras un una uno unos y ya " +
  "ao aos as às com da das de do dos ela ele eles em entre essa esse está foi foram mais mas na nas no nos num numa o os ou para pela pelas pelo pelos por que se sem ser seu sua são também tem um uma é " +
  "the and of to in for on at by with from is was are were be been has have had it its this that as an or not but which who said says").split(" "))
const ABBR = /\b(sr|sra|dr|dra|lic|ing|mtro|prof|gral|gob|av|núm|no|pág|p|vs|etc|ee\.uu|e\.u\.a|eua|jr|st|mr|mrs|ms|inc|ltd|s\.a|c\.v)\.$/i

export function sentences(p: string): string[] {
  const out: string[] = []; let cur = ""
  for (const part of p.split(/(?<=[.!?…])\s+(?=["«“¿¡(]?[A-ZÁÉÍÓÚÑÂÊÔÃÕÇ0-9])/)) {
    cur = cur ? `${cur} ${part}` : part
    if (!ABBR.test(cur.trim()) && !/\b[A-Z]\.$/.test(cur.trim())) { out.push(cur.trim()); cur = "" }
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]{3,}/g)?.filter(w => !STOP.has(w)) ?? []
const overlap = (a: string[], b: string[]) => { const B = new Set(b); return a.length ? a.filter(w => B.has(w)).length / a.length : 0 }

/**
 * Picks the 2–3 most representative sentences (word frequency + a bonus for the lead and for
 * sentences with numbers, as polls are about figures), keeps them in reading order, ≤ maxChars.
 * `avoid` (title, outlet's teaser) is used to skip sentences that only repeat it.
 */
export function summarize(paragraphs: string[], opts: { maxChars?: number; avoid?: string[] } = {}): string | undefined {
  const max = opts.maxChars ?? 330
  const all = paragraphs.flatMap((p, pi) => sentences(p).map((s, si) => ({ s, pi, si })))
    .filter(x => x.s.length >= 40 && x.s.length <= 400 && !BOILER.test(x.s) && !/[:]$/.test(x.s))
  if (!all.length) return undefined
  const freq = new Map<string, number>()
  all.forEach(x => new Set(words(x.s)).forEach(w => freq.set(w, (freq.get(w) ?? 0) + 1)))
  const top = Math.max(1, ...freq.values())
  const avoid = (opts.avoid ?? []).filter(Boolean).map(words)
  const scored = all.map((x, i) => {
    const w = words(x.s); if (!w.length) return { ...x, i, score: -1 }
    const base = w.reduce((a, t) => a + (freq.get(t) ?? 0) / top, 0) / Math.sqrt(w.length)
    const lead = x.pi === 0 && x.si === 0 ? 1 : x.pi === 0 ? 0.4 : x.pi === 1 ? 0.25 : x.pi < 4 ? 0.1 : 0
    const figures = /\d/.test(x.s) ? 0.15 : 0
    const quote = /^["«“—–-]/.test(x.s) || /\b(afirmou|disse|declarou|afirmó|dijo|declaró|said)\b[^.]*\.$/.test(x.s) && /[—"«“]/.test(x.s) ? -2 : 0   // quoted speech: never in a summary
    const method = /(margen de error|margem de erro|margin of error|nivel de confianza|nível de confiança|ficha técnica|metodolog)/i.test(x.s) ? -0.45 : 0
    const repeats = avoid.some(a => overlap(w, a) > 0.7) ? -1 : 0
    return { ...x, i, score: base + lead + figures + quote + method + repeats }
  }).sort((a, b) => b.score - a.score)

  const picked: typeof scored = []
  for (const c of scored) {
    if (c.score < 0) continue
    if (picked.some(p => overlap(words(c.s), words(p.s)) > 0.5)) continue
    const len = picked.reduce((a, p) => a + p.s.length + 1, 0)
    if (len + c.s.length > max && picked.length) continue
    picked.push(c); if (picked.length === 3) break
  }
  if (!picked.length) { const s = all[0].s; return s.length > max ? s.slice(0, s.lastIndexOf(" ", max - 1)) + "…" : s }
  return picked.sort((a, b) => a.i - b.i).map(p => p.s).join(" ")
}
