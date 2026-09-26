/**
 * Reads a news page's HTML and returns what a link card needs:
 * title, summary, thumbnail, outlet, logo, country and publication date.
 * Sources, in order of trust: JSON-LD (NewsArticle), Open Graph, Twitter cards, plain <meta>/<title>.
 * Pure function: used by the server endpoint (api/preview) and by the tests.
 */

import { fixTitle } from "./title-case"

export type LinkMeta = {
  url: string
  title?: string
  description?: string
  image?: string
  outlet?: string
  favicon?: string
  country?: string        // ISO 3166-1 alpha-2
  published?: string      // YYYY-MM-DD
  author?: string
  lang?: string
  kind?: "articulo" | "entrevista"
  summary?: string                      // generated from the article body
  summaryVia?: "ia" | "automatico"     // Claude, or extractive (key sentences)
  aiTitle?: string                      // headline rewritten in Spanish by Claude (the original stays in `title`)
  words?: number                        // length of the article body that was read
  guessed?: boolean                     // title/date deduced from the URL only
  aiConfigured?: boolean                // the server has an Anthropic key
}

/** Known outlets: the domain decides the name and the country when the page doesn't say. */
const OUTLETS: Record<string, [string, string]> = {
  "globo.com": ["O Globo", "BR"], "oglobo.globo.com": ["O Globo", "BR"], "g1.globo.com": ["g1", "BR"], "estadao.com.br": ["Estadão", "BR"], "folha.uol.com.br": ["Folha de S.Paulo", "BR"],
  "eluniversal.com.mx": ["El Universal", "MX"], "milenio.com": ["Milenio", "MX"], "reforma.com": ["Reforma", "MX"], "elfinanciero.com.mx": ["El Financiero", "MX"],
  "excelsior.com.mx": ["Excélsior", "MX"], "jornada.com.mx": ["La Jornada", "MX"], "proceso.com.mx": ["Proceso", "MX"], "animalpolitico.com": ["Animal Político", "MX"],
  "elsoldetoluca.com.mx": ["El Sol de Toluca", "MX"], "oem.com.mx": ["OEM", "MX"], "heraldodemexico.com.mx": ["El Heraldo de México", "MX"], "eleconomista.com.mx": ["El Economista", "MX"],
  "sdpnoticias.com": ["SDP Noticias", "MX"], "lasillarota.com": ["La Silla Rota", "MX"], "aristeguinoticias.com": ["Aristegui Noticias", "MX"], "expansion.mx": ["Expansión", "MX"],
  "nmas.com.mx": ["N+", "MX"], "tvazteca.com": ["TV Azteca", "MX"], "radioformula.com.mx": ["Radio Fórmula", "MX"], "adn40.mx": ["ADN40", "MX"], "24-horas.mx": ["24 Horas", "MX"],
  "elimparcial.com": ["El Imparcial", "MX"], "infobae.com": ["Infobae", ""], "elpais.com": ["El País", "ES"], "bloomberglinea.com": ["Bloomberg Línea", ""],
  "reuters.com": ["Reuters", ""], "nytimes.com": ["The New York Times", "US"], "washingtonpost.com": ["The Washington Post", "US"], "cnn.com": ["CNN", "US"],
  "youtube.com": ["YouTube", ""], "youtu.be": ["YouTube", ""], "x.com": ["X", ""], "twitter.com": ["X", ""], "facebook.com": ["Facebook", ""], "tiktok.com": ["TikTok", ""], "vimeo.com": ["Vimeo", ""],
}
const TLD_COUNTRY: Record<string, string> = { mx: "MX", br: "BR", es: "ES", ar: "AR", co: "CO", cl: "CL", pe: "PE", uy: "UY", ec: "EC", ve: "VE", gt: "GT", us: "US", uk: "GB", de: "DE", fr: "FR", it: "IT", pt: "PT" }

export const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase() } catch { return "" } }

export function outletFromHost(host: string): { outlet?: string; country?: string } {
  for (let h = host; h.includes("."); h = h.slice(h.indexOf(".") + 1)) {
    const hit = OUTLETS[h]; if (hit) return { outlet: hit[0], country: hit[1] || undefined }
  }
  const tld = host.split(".").pop() ?? ""
  return { country: TLD_COUNTRY[tld] }
}

export const isVideoUrl = (u: string) => /(youtube\.com\/(watch|shorts|live)|youtu\.be\/|vimeo\.com\/\d|facebook\.com\/.*\/videos|fb\.watch|tiktok\.com\/@.+\/video)/i.test(u)
export const youtubeId = (u: string) => u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/)?.[1]

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", atilde: "ã", otilde: "õ", ccedil: "ç", ecirc: "ê", ocirc: "ô", acirc: "â", uuml: "ü", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", mdash: "—", ndash: "–", hellip: "…" }
export const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m)
  .replace(/\s+/g, " ").trim()

const attrs = (tag: string) => {
  const o: Record<string, string> = {}
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)) o[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? ""
  return o
}
const abs = (u: string | undefined, base: string) => { if (!u) return undefined; try { return new URL(decode(u), base).href } catch { return undefined } }
const day = (s: string | undefined) => {
  if (!s) return undefined
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`
  const d = new Date(s); return isNaN(+d) ? undefined : d.toISOString().slice(0, 10)
}
const clip = (s: string | undefined, n = 280) => { if (!s) return undefined; const t = decode(s); return t.length > n ? t.slice(0, t.lastIndexOf(" ", n - 1) > n * 0.6 ? t.lastIndexOf(" ", n - 1) : n - 1) + "…" : t }

/* eslint-disable @typescript-eslint/no-explicit-any */
function jsonLd(html: string): any[] {
  const out: any[] = []
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1].trim())
      const walk = (x: any) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { out.push(x); if (x["@graph"]) walk(x["@graph"]) } }
      walk(j)
    } catch { /* malformed JSON-LD is common; ignore */ }
  }
  return out
}
const ldImage = (v: any): string | undefined => typeof v === "string" ? v : Array.isArray(v) ? ldImage(v[0]) : v?.url ?? v?.contentUrl
const ldName = (v: any): string | undefined => typeof v === "string" ? v : Array.isArray(v) ? ldName(v[0]) : v?.name
/* eslint-enable @typescript-eslint/no-explicit-any */

export function parseMeta(html: string, pageUrl: string): LinkMeta {
  const head = html.slice(0, 400_000)
  const meta = new Map<string, string>()
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]); const k = (a.property ?? a.name ?? a.itemprop ?? "").toLowerCase()
    if (k && a.content != null && !meta.has(k)) meta.set(k, a.content)
  }
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(m => attrs(m[0]))
  const canonical = abs(links.find(l => /\bcanonical\b/i.test(l.rel ?? ""))?.href ?? meta.get("og:url"), pageUrl) ?? pageUrl
  const base = canonical

  const ld = jsonLd(head)
  const art = ld.find(x => /(News)?Article|Report|BlogPosting|VideoObject/i.test([].concat(x["@type"] ?? []).join(" ")))
  const org = art?.publisher ?? ld.find(x => /Organization|NewsMediaOrganization/.test([].concat(x["@type"] ?? []).join(" ")))

  const title = meta.get("og:title") ?? meta.get("twitter:title") ?? art?.headline ?? head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  const description = meta.get("og:description") ?? meta.get("twitter:description") ?? meta.get("description") ?? art?.description
  const image = meta.get("og:image:secure_url") ?? meta.get("og:image") ?? meta.get("og:image:url") ?? meta.get("twitter:image") ?? meta.get("twitter:image:src") ?? ldImage(art?.image) ?? ldImage(art?.thumbnailUrl)
  const published = day(meta.get("article:published_time") ?? meta.get("og:article:published_time") ?? art?.datePublished ?? art?.uploadDate ?? meta.get("date") ?? meta.get("pubdate") ?? meta.get("datepublished") ?? head.match(/<time[^>]+datetime=["']([^"']+)/i)?.[1])
  const iconLink = links.filter(l => /\bicon\b/i.test(l.rel ?? "")).sort((a, b) => (parseInt(b.sizes ?? "0") || 0) - (parseInt(a.sizes ?? "0") || 0))
  const appleIcon = links.find(l => /apple-touch-icon/i.test(l.rel ?? ""))
  const host = hostOf(canonical) || hostOf(pageUrl)
  const known = outletFromHost(host)
  const siteName = meta.get("og:site_name") ?? meta.get("application-name") ?? ldName(org)
  const lang = head.match(/<html[^>]*\blang=["']?([\w-]+)/i)?.[1] ?? meta.get("og:locale")?.replace("_", "-")
  const langCountry = lang?.split("-")[1]?.toUpperCase()
  const cleanTitle = title ? decode(title).replace(new RegExp(`\\s*[|\\-–—]\\s*(${(siteName ?? known.outlet ?? "§").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\s*$`, "i"), "") : undefined

  return {
    url: canonical,
    title: cleanTitle ? fixTitle(cleanTitle, { lang: lang?.slice(0, 2), context: [description ?? ""].map(decode) }) : undefined,   // ALL-CAPS headlines → sentence case
    description: clip(description),
    image: abs(image, base),
    outlet: known.outlet ?? (siteName ? decode(siteName) : undefined) ?? host,
    favicon: abs(appleIcon?.href ?? iconLink[0]?.href, base) ?? (host ? `https://${host}/favicon.ico` : undefined),
    country: known.country ?? (langCountry && langCountry.length === 2 ? langCountry : undefined),
    published,
    author: ldName(art?.author) ?? meta.get("author") ?? meta.get("article:author"),
    lang: lang?.slice(0, 2),
    kind: isVideoUrl(canonical) || /video/i.test(meta.get("og:type") ?? "") ? "entrevista" : "articulo",
  }
}

/** Guard for the server endpoint: public http(s) URLs only (no localhost / private ranges). */
export function isPublicHttpUrl(u: string): boolean {
  let x: URL; try { x = new URL(u) } catch { return false }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password) return false
  const h = x.hostname.toLowerCase().replace(/^\[|\]$/g, "")
  if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || h === "localhost") return false
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(h)) return false
  if (/^(::1?|f[cd][0-9a-f]{2}:|fe80:)/i.test(h) || /^\d+$/.test(h)) return false
  return true
}

/**
 * Best guess from the link alone (no network), for when the page can't be read:
 * headline from the URL slug and date from /2025/02/25/ style paths.
 * e.g. …/2025/02/brasileira-atlasintel-lidera-ranking-de-institutos.ghtml
 *   → "Brasileira atlasintel lidera ranking de institutos", published "2025-02".
 */
export function guessFromUrl(u: string): { title?: string; published?: string } {
  let x: URL; try { x = new URL(u) } catch { return {} }
  const segs = x.pathname.split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s) } catch { return s } })
  const slug = [...segs].reverse()
    .map(s => s.replace(/\.(g?html?|shtml|php|aspx?|amp)$/i, "").replace(/([_-](?:\d{5,}|[a-z0-9]{0,3}\d[a-z0-9]{4,}))+$/i, "").replace(/^\d{5,}[_-]/, ""))
    .find(s => (s.match(/[-_]/g)?.length ?? 0) >= 2 && /[a-záéíóúñãõç]{3}/i.test(s))
  const title = slug ? slug.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().replace(/^./, c => c.toUpperCase()) : undefined
  const path = x.pathname
  const d = path.match(/\/((?:19|20)\d{2})[/-](0[1-9]|1[0-2])(?:[/-](0[1-9]|[12]\d|3[01]))?(?:\/|$|-)/) ?? path.match(/[/_-]((?:19|20)\d{2})(0[1-9]|1[0-2])([0-2]\d|3[01])(?=[/_.-]|$)/)
  const published = d ? (d[3] ? `${d[1]}-${d[2]}-${d[3]}` : undefined) : undefined
  return { title, published }
}
