/**
 * Server-side half of the link preview: downloads the article's HTML (max 1.5 MB, 8 s,
 * public http(s) only, redirects re-checked) and returns LinkMeta as JSON.
 * Shared by api/preview.ts (Vercel), netlify/functions/preview.mts and the Vite dev server.
 */
import { isPublicHttpUrl, parseMeta, type LinkMeta } from "../src/lib/link-meta"
import { extractArticle, summarize } from "../src/lib/article-text"
import { fixTitle } from "../src/lib/title-case"
import { aiEnabled, summarizeWithClaude } from "./summarize-ai"

const UA = "Mozilla/5.0 (compatible; OlivaresPlataBot/1.0; +https://olivaresplata.com.mx) link-preview"
const MAX = 1_500_000

/**
 * `summary`: also read the article body and have Claude write a Spanish summary.
 * `ai: false` (cost guard refused, see guard.ts) or no ANTHROPIC_API_KEY → key-sentence summary instead.
 */
export async function fetchPreview(target: string, opts: { summary?: boolean; ai?: boolean } = {}): Promise<{ status: number; body: LinkMeta | { error: string } }> {
  if (!isPublicHttpUrl(target)) return { status: 400, body: { error: "URL no válida (use un enlace público http/https)." } }
  let url = target
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000)
  try {
    let res: Response | null = null
    for (let hop = 0; hop < 5; hop++) {
      res = await fetch(url, { redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "es-MX,es;q=0.9,pt;q=0.8,en;q=0.7" } })
      const loc = res.headers.get("location")
      if (res.status >= 300 && res.status < 400 && loc) {
        url = new URL(loc, url).href
        if (!isPublicHttpUrl(url)) return { status: 400, body: { error: "El enlace redirige a una dirección no permitida." } }
        continue
      }
      break
    }
    if (!res || !res.ok) return { status: 502, body: { error: `El sitio respondió ${res?.status ?? "sin respuesta"}.` } }
    if (!/html|xml/i.test(res.headers.get("content-type") ?? "html")) return { status: 415, body: { error: "El enlace no es una página web." } }
    const reader = res.body?.getReader(); let html = ""; let size = 0
    if (reader) {
      const dec = new TextDecoder("utf-8")
      for (;;) {
        const { done, value } = await reader.read(); if (done) break
        size += value.length; html += dec.decode(value, { stream: true })
        if (size > MAX || (!opts.summary && /<\/head>/i.test(html))) { reader.cancel().catch(() => {}); break }
      }
    }
    const meta = parseMeta(html, url)
    if (!opts.summary) return { status: 200, body: meta }
    // Title / thumbnail fallbacks from the page itself, then the summary.
    const art = extractArticle(html, meta.url)
    const wc = (x?: string) => x?.split(/\s+/).filter(Boolean).length ?? 0
    if (art.h1 && (!meta.title || (wc(meta.title) < 4 && wc(art.h1) >= 4))) meta.title = fixTitle(art.h1, { lang: meta.lang, context: art.paragraphs.slice(0, 3) })   // generic <title> like «Inicio»
    if (!meta.image && art.image) meta.image = art.image
    meta.words = art.words
    meta.aiConfigured = aiEnabled()
    const ai = aiEnabled() && opts.ai !== false && art.words >= 60 ? await summarizeWithClaude({ title: meta.title, outlet: meta.outlet, lang: meta.lang, text: art.paragraphs.join("\n\n") }) : null
    const auto = ai ? null : summarize(art.paragraphs, { avoid: [meta.title ?? "", meta.description ?? ""] })
    if (ai) { meta.summary = ai.summary; meta.summaryVia = "ia"; if (ai.title) meta.aiTitle = ai.title }
    else if (auto && art.words >= 60) { meta.summary = auto; meta.summaryVia = "automatico" }
    return { status: 200, body: meta }
  } catch (e) {
    return { status: 504, body: { error: (e as Error).name === "AbortError" ? "El sitio tardó demasiado en responder." : "No se pudo descargar la página." } }
  } finally { clearTimeout(t) }
}

export const HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=86400, s-maxage=86400" }
