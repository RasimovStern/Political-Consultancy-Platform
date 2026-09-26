/**
 * Link preview in the browser: paste a news URL, get title, summary, thumbnail, outlet and date.
 * 1. The site's own endpoint /api/preview (server/fetch-preview.ts): reads the page's
 *    Open Graph / JSON-LD tags. Works for any site once the site is hosted (Vercel/Netlify) or in `npm run dev`.
 * 2. Fallback: Microlink's public API (free tier, ~50 links/day), for static hosting without functions.
 * 3. YouTube links: thumbnail from i.ytimg.com and title from noembed.com (no server needed).
 * 4. Last resort: outlet and country from the domain; the admin types the rest.
 */
import { guessFromUrl, hostOf, isVideoUrl, outletFromHost, youtubeId, type LinkMeta } from "@/lib/link-meta"
import { fixTitle } from "@/lib/title-case"

const langOf = (country?: string) => (country === "BR" || country === "PT" ? "pt" : "es")

export type PreviewVia = "sitio" | "microlink" | "youtube" | "dominio"
export type PreviewResult = { meta: LinkMeta; via: PreviewVia; error?: string }

let fetcher: typeof fetch = (...a) => fetch(...a)
export const setPreviewFetcher = (f: typeof fetch) => { fetcher = f }

/** Adds https://, drops tracking parameters (utm_*, fbclid, gclid…) and the #fragment. */
export function normaliseUrl(input: string): string | null {
  const s = input.trim().replace(/^<|>$/g, "")
  if (!s) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    if (!u.hostname.includes(".")) return null
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|igshid$|si$|ref$|ref_src$|__twitter)/i.test(k)) u.searchParams.delete(k)
    u.hash = ""
    return u.href
  } catch { return null }
}

async function json(url: string, ms = 10000): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms)
  try { const r = await fetcher(url, { signal: c.signal, headers: { Accept: "application/json" } }); return r.headers.get("content-type")?.includes("json") ? await r.json() : null }
  catch { return null } finally { clearTimeout(t) }
}

const base = (u: string): LinkMeta => {
  const host = hostOf(u); const k = outletFromHost(host)
  return { url: u, outlet: k.outlet ?? host, country: k.country, favicon: `https://${host}/favicon.ico`, kind: isVideoUrl(u) ? "entrevista" : "articulo" }
}
const merge = (a: LinkMeta, b: Partial<LinkMeta>): LinkMeta => {
  const o = { ...a }
  for (const [k, v] of Object.entries(b)) if (v != null && v !== "") (o as Record<string, unknown>)[k] = v
  return o
}
const CACHE = "op:link:"
const cacheGet = (u: string): PreviewResult | null => { try { const v = JSON.parse(localStorage.getItem(CACHE + u) ?? "null"); return v && Date.now() - v.t < 7 * 864e5 ? v.d : null } catch { return null } }
const cacheSet = (u: string, d: PreviewResult) => { try { localStorage.setItem(CACHE + u, JSON.stringify({ t: Date.now(), d })) } catch { /* storage full */ } }

export async function previewLink(input: string, opts: { fresh?: boolean } = {}): Promise<PreviewResult> {
  const url = normaliseUrl(input)
  if (!url) return { meta: { url: input }, via: "dominio", error: "Eso no parece un enlace. Pegue la dirección completa de la nota (https://…)." }
  if (!opts.fresh) { const c = cacheGet(url); if (c) return c }
  let meta = base(url)
  const done = (via: PreviewVia, error?: string) => { const r = { meta, via, error }; if (!error) cacheSet(url, r); return r }

  const yt = youtubeId(url)
  if (yt) {
    meta = merge(meta, { image: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, kind: "entrevista", favicon: "https://www.youtube.com/favicon.ico" })
    const o = await json(`https://noembed.com/embed?url=${encodeURIComponent(url)}`)
    if (o?.title) { meta = merge(meta, { title: o.title, outlet: o.author_name ? `${o.author_name} · YouTube` : "YouTube" }); return done("youtube") }
  }

  const own = await json(`${import.meta.env?.BASE_URL ?? "/"}api/preview?url=${encodeURIComponent(url)}${opts.fresh ? `&t=${Date.now()}` : ""}`, 30000)
  if (own?.title) { meta = merge(meta, { ...own, url: own.url || url }); return done("sitio") }

  const ml = await json(`https://api.microlink.io/?url=${encodeURIComponent(url)}`, 15000)
  if (ml?.status === "success" && ml.data?.title) {
    const d = ml.data
    meta = merge(meta, {
      title: fixTitle(d.title, { lang: d.lang, context: [d.description ?? ""] }), description: d.description, image: d.image?.url, favicon: d.logo?.url,
      outlet: outletFromHost(hostOf(url)).outlet ?? d.publisher, published: d.date?.slice(0, 10), author: d.author, lang: d.lang,
    })
    return done("microlink")
  }
  if (meta.image) return done("youtube")
  // Nothing could read the page: take what the link itself says.
  const g = guessFromUrl(url)
  meta = merge(meta, { title: g.title ? fixTitle(g.title, { guessed: true, lang: langOf(meta.country) }) : undefined, published: g.published, guessed: true })
  return done("dominio", "No se pudo abrir la página de la nota desde aquí." + (g.title ? " El titular se dedujo del enlace: revise acentos y mayúsculas." : "") +
    " Para el resumen, siga el paso marcado en amarillo.")
}
