import { readFileSync } from "node:fs"
import { guessFromUrl, isPublicHttpUrl, parseMeta, outletFromHost } from "../src/lib/link-meta"
import { normaliseUrl, previewLink, setPreviewFetcher } from "../src/lib/link-preview"
import { fetchPreview } from "../server/fetch-preview"

let ok = 0, bad = 0
const check = (name: string, cond: unknown, got?: unknown) => { if (cond) ok++; else { bad++; console.log("✗", name, got ?? "") } }
const g = globalThis as unknown as { localStorage: Storage }
const store = new Map<string, string>()
g.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: k => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0 }

// 1. O Globo (the example from the brief)
const OG = "https://oglobo.globo.com/blogs/pulso/post/2025/02/brasileira-atlasintel-lidera-ranking-de-institutos-de-pesquisa-do-fundador-do-fivethirtyeight.ghtml"
const m = parseMeta(readFileSync("test/fixtures/oglobo-atlasintel.html", "utf8"), OG + "?utm_source=x")
check("globo title", m.title === "Brasileira AtlasIntel lidera ranking de institutos de pesquisa do fundador do FiveThirtyEight", m.title)
check("globo summary", m.description?.startsWith("Índice elaborado pelo estatístico americano Nate Silver"), m.description)
check("globo image", m.image === "https://s2-oglobo.glbimg.com/example/dixville-notch.jpg", m.image)
check("globo outlet", m.outlet === "O Globo", m.outlet)
check("globo country", m.country === "BR", m.country)
check("globo date", m.published === "2025-02-25", m.published)
check("globo canonical", m.url === OG, m.url)
check("globo favicon (apple icon)", m.favicon?.endsWith("apple-touch-icon.png"), m.favicon)
check("globo kind", m.kind === "articulo")

// 2. Only <title> + name=description, relative image, entities, site suffix stripped
const h2 = `<html lang="es-MX"><head><title>Encuesta: Morena aventaja en Sonora &mdash; El Sol de Toluca</title>
<meta name="description" content="Olivares Plata publica su sondeo de julio &amp; agosto"><meta name="twitter:image" content="/img/a.jpg">
<time datetime="2026-07-14T10:00">14 jul</time></head>`
const m2 = parseMeta(h2, "https://www.elsoldetoluca.com.mx/local/encuesta-sonora-123.html")
check("sol title stripped", m2.title === "Encuesta: Morena aventaja en Sonora", m2.title)
check("sol entities", m2.description === "Olivares Plata publica su sondeo de julio & agosto", m2.description)
check("sol relative image", m2.image === "https://www.elsoldetoluca.com.mx/img/a.jpg", m2.image)
check("sol outlet+country", m2.outlet === "El Sol de Toluca" && m2.country === "MX", m2)
check("sol <time>", m2.published === "2026-07-14", m2.published)

// 3. JSON-LD only (@graph), unknown outlet with og:site_name missing
const h3 = `<head><script type="application/ld+json">{"@graph":[{"@type":"WebSite"},{"@type":["NewsArticle"],"headline":"Nota &quot;x&quot;","description":"Resumen","image":[{"url":"https://cdn.x.mx/i.png"}],"datePublished":"2026-03-01","publisher":{"name":"Diario X"}}]}</script></head>`
const m3 = parseMeta(h3, "https://diariox.mx/n/1")
check("ld headline", m3.title === 'Nota "x"', m3.title)
check("ld image", m3.image === "https://cdn.x.mx/i.png", m3.image)
check("ld date/publisher", m3.published === "2026-03-01" && m3.outlet === "Diario X", m3)
check("tld country", m3.country === "MX", m3.country)

// 4. Long summary is clipped at a word
const long = "palabra ".repeat(80)
check("clip", (parseMeta(`<meta property="og:description" content="${long}">`, "https://a.com").description?.length ?? 0) <= 281)

// 5. URL handling
check("normalise adds https + drops utm", normaliseUrl("oglobo.globo.com/a?utm_source=x&id=2#top") === "https://oglobo.globo.com/a?id=2")
check("normalise rejects text", normaliseUrl("hola mundo") === null)
check("ssrf localhost", !isPublicHttpUrl("http://localhost:3000/x"))
check("ssrf private", !isPublicHttpUrl("http://192.168.1.4/") && !isPublicHttpUrl("http://10.0.0.1/") && !isPublicHttpUrl("http://169.254.169.254/latest"))
check("ssrf file", !isPublicHttpUrl("file:///etc/passwd"))
check("public ok", isPublicHttpUrl(OG))
check("outlet subdomain", outletFromHost("g1.globo.com").outlet === "g1" && outletFromHost("blogs.eluniversal.com.mx").outlet === "El Universal")

// 5a. Headline capitalisation
{
  const { fixTitle } = await import("../src/lib/title-case")
  const T = (t: string, o: Parameters<typeof fixTitle>[1], want: string) => check(`case: ${want}`, fixTitle(t, o) === want, fixTitle(t, o))
  T("Brasileira atlasintel lidera ranking de institutos de pesquisa do fundador do fivethirtyeight", { guessed: true, lang: "pt" }, "Brasileira AtlasIntel lidera ranking de institutos de pesquisa do fundador do FiveThirtyEight")
  T("Encuesta morena aventaja en sonora segun olivares plata", { guessed: true }, "Encuesta Morena aventaja en Sonora según Olivares Plata")
  T("MORENA AVENTAJA EN SONORA SEGÚN ENCUESTA DE OLIVARES PLATA; PAN, EN SEGUNDO LUGAR", {}, "Morena aventaja en Sonora según encuesta de Olivares Plata; PAN, en segundo lugar")
  T("Pan y pri pierden terreno en el estado de mexico; movimiento ciudadano crece", { guessed: true }, "PAN y PRI pierden terreno en el Estado de México; Movimiento Ciudadano crece")
  T("Na eleicao de sao paulo, pt lidera pesquisa", { guessed: true, lang: "pt" }, "Na eleição de São Paulo, PT lidera pesquisa")
  T("Encuesta de gobernador en nuevo leon: samuel garcia", { guessed: true, context: ["El gobernador Samuel García presentó su informe."] }, "Encuesta de gobernador en Nuevo León: Samuel García")
  T("Podemos ganar, dice el candidato", { guessed: true }, "Podemos ganar, dice el candidato")
  T("Brasileira AtlasIntel lidera ranking de institutos", {}, "Brasileira AtlasIntel lidera ranking de institutos")   // outlet casing untouched
  const allCaps = parseMeta('<meta property="og:title" content="SHEINBAUM MANTIENE 70% DE APROBACIÓN: ENCUESTA"><meta property="og:description" content="La presidenta Claudia Sheinbaum…">', "https://www.elfinanciero.com.mx/nacional/x")
  check("og all caps fixed", allCaps.title === "Sheinbaum mantiene 70% de aprobación: encuesta", allCaps.title)
}

// 5b. Guess from the link alone
check("guess globo", guessFromUrl(OG).title === "Brasileira atlasintel lidera ranking de institutos de pesquisa do fundador do fivethirtyeight", guessFromUrl(OG))
check("guess date elpais", guessFromUrl("https://elpais.com/mexico/2026-07-14/la-encuesta-de-sonora.html").published === "2026-07-14")
check("guess skips numeric id", guessFromUrl("https://www.excelsior.com.mx/nacional/sheinbaum-aprobacion-encuesta/1712345").title === "Sheinbaum aprobacion encuesta")
check("guess nothing", guessFromUrl("https://www.reforma.com/").title === undefined)

// 6. Browser chain: own endpoint → microlink → domain
const J = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } })
setPreviewFetcher((async (u: string) => u.includes("/api/preview") ? J(parseMeta(readFileSync("test/fixtures/oglobo-atlasintel.html", "utf8"), OG)) : J({})) as typeof fetch)
const r1 = await previewLink(OG)
check("chain own endpoint", r1.via === "sitio" && r1.meta.title?.startsWith("Brasileira") && r1.meta.image, r1)
store.clear()
setPreviewFetcher((async (u: string) => u.includes("/api/preview") ? new Response("<html>404</html>", { status: 404, headers: { "content-type": "text/html" } })
  : u.includes("microlink") ? J({ status: "success", data: { title: "T", description: "D", image: { url: "https://i/x.jpg" }, logo: { url: "https://i/l.png" }, publisher: "Estadão", date: "2025-02-19T10:00:00.000Z" } }) : J({})) as typeof fetch)
const r2 = await previewLink("https://www.estadao.com.br/economia/atlasintel-ranking/")
check("chain microlink", r2.via === "microlink" && r2.meta.outlet === "Estadão" && r2.meta.country === "BR" && r2.meta.published === "2025-02-19", r2)
store.clear()
setPreviewFetcher((async () => { throw new Error("offline") }) as typeof fetch)
const r3 = await previewLink("https://www.milenio.com/politica/nota-1")
check("chain domain fallback", r3.via === "dominio" && r3.meta.outlet === "Milenio" && r3.meta.country === "MX" && !!r3.error && r3.meta.title === "Nota 1" === false, r3)
const r3b = await previewLink(OG)
check("offline title from slug", r3b.via === "dominio" && r3b.meta.title === "Brasileira AtlasIntel lidera ranking de institutos de pesquisa do fundador do FiveThirtyEight" && r3b.meta.outlet === "O Globo" && r3b.meta.country === "BR", r3b)
const r4 = await previewLink("https://youtu.be/dQw4w9WgXcQ?si=abc")
check("youtube offline still has thumbnail", r4.meta.image === "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" && r4.meta.kind === "entrevista", r4)

// 7. Server endpoint: redirects are re-checked, non-HTML refused
const real = globalThis.fetch
globalThis.fetch = (async (u: string) => u.startsWith("https://short.ly") ? new Response(null, { status: 301, headers: { location: "http://127.0.0.1/admin" } })
  : u.startsWith("https://pdf.mx") ? new Response("%PDF", { headers: { "content-type": "application/pdf" } })
  : new Response(readFileSync("test/fixtures/oglobo-atlasintel.html"), { headers: { "content-type": "text/html; charset=utf-8" } })) as typeof fetch
check("server blocks redirect to private", (await fetchPreview("https://short.ly/x")).status === 400)
check("server refuses pdf", (await fetchPreview("https://pdf.mx/a.pdf")).status === 415)
const s1 = await fetchPreview(OG)
check("server ok", s1.status === 200 && "title" in s1.body && s1.body.outlet === "O Globo", s1)
check("server rejects localhost", (await fetchPreview("http://localhost/")).status === 400)
globalThis.fetch = real

console.log(`${ok} passed, ${bad} failed`); if (bad) process.exit(1)
