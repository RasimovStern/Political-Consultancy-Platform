import { readFileSync } from "node:fs"
import { extractArticle, sentences, summarize } from "../src/lib/article-text"
import { fetchPreview } from "../server/fetch-preview"

let ok = 0, bad = 0
const check = (name: string, cond: unknown, got?: unknown) => { if (cond) ok++; else { bad++; console.log("✗", name, JSON.stringify(got, null, 1)?.slice(0, 900) ?? "") } }
const OG = "https://oglobo.globo.com/blogs/pulso/post/2025/02/brasileira-atlasintel-lidera-ranking-de-institutos-de-pesquisa-do-fundador-do-fivethirtyeight.ghtml"
const html = readFileSync("test/fixtures/oglobo-atlasintel.html", "utf8")

// 1. Body extraction: keeps the article, drops menus, captions, "Leia também", ads, newsletter, footer
const a = extractArticle(html, OG)
check("paragraph count", a.paragraphs.length === 6, a.paragraphs)
check("drops boilerplate", !a.paragraphs.some(p => /Leia também|Publicidade|newsletter|Todos direitos|Menu principal|Foto:/i.test(p)), a.paragraphs)
check("h1", a.h1?.startsWith("Brasileira AtlasIntel lidera"), a.h1)
check("body image skips logo", a.image === "https://s2-oglobo.glbimg.com/body/foto-dixville.jpg", a.image)
check("words", a.words > 120, a.words)

// 2. Sentence splitting keeps abbreviations and decimals together
check("abbr", sentences("El Dr. Pérez dijo que EE.UU. crecerá 2.5 por ciento. Luego habló el Sr. López.").length === 2, sentences("El Dr. Pérez dijo que EE.UU. crecerá 2.5 por ciento. Luego habló el Sr. López."))

// 3. Extractive summary: 2–3 key sentences, ≤300 chars, not a copy of the teaser, no quotes
const sum = summarize(a.paragraphs, { avoid: ["Brasileira AtlasIntel lidera ranking de institutos de pesquisa do fundador do FiveThirtyEight", "Índice elaborado pelo estatístico americano Nate Silver mede histórico de precisão dos resultados de levantamentos nos EUA"] })
console.log("  resumen automático:", sum)
check("summary exists", !!sum && sum.length >= 80 && sum.length <= 330, sum)
check("summary starts with the lead", sum?.startsWith("A AtlasIntel, instituto de pesquisa fundado no Brasil"), sum)
check("summary skips the quote", !sum?.includes("impressionante"), sum)
check("summary no boilerplate", !/Leia|Publicidade/.test(sum ?? ""), sum)

// 4. Spanish page with no preview tags: title from <h1>, image from the body, summary from <p>
const es = `<html lang="es"><head><title>Inicio</title></head><body><div class="nota-cuerpo">
<h1>Encuesta de Olivares Plata: Morena aventaja por 12 puntos en Sonora</h1><img src="/fotos/sonora.jpg" width="900">
<p>La consultora Olivares Plata publicó este lunes su encuesta estatal de julio, levantada entre el 3 y el 8 de julio con 1,200 entrevistas cara a cara en Sonora.</p>
<p>De acuerdo con el estudio, Morena obtiene 41 por ciento de la intención de voto, frente a 29 por ciento del PAN y 11 por ciento de Movimiento Ciudadano.</p>
<p>Lee también: ¿Quién gobernará Sonora?</p>
<p>El margen de error es de más/menos 2.8 puntos con un nivel de confianza de 95 por ciento, según la ficha técnica del estudio.</p></div></body></html>`
globalThis.fetch = (async (u: string) => u.includes("elimparcial") ? new Response(es, { headers: { "content-type": "text/html" } })
  : new Response(html, { headers: { "content-type": "text/html" } })) as typeof fetch
const r = await fetchPreview("https://www.elimparcial.com/sonora/encuesta-olivares-plata-123.html", { summary: true })
const b = r.body as Record<string, unknown>
check("es title from h1", b.title === "Encuesta de Olivares Plata: Morena aventaja por 12 puntos en Sonora", b)
check("es image from body", b.image === "https://www.elimparcial.com/fotos/sonora.jpg", b.image)
console.log("  resumen ES:", b.summary)
check("es summary automatic", b.summaryVia === "automatico" && String(b.summary).includes("41 por ciento"), b.summary)
check("es outlet/country", b.outlet === "El Imparcial" && b.country === "MX", b)

// 5. AI path: with ANTHROPIC_API_KEY the endpoint asks Claude (mocked), in Spanish; the key goes only in the header
process.env.ANTHROPIC_API_KEY = "test-key"
let sent: { headers?: Record<string, string>; body?: string } = {}
globalThis.fetch = (async (u: string, init?: RequestInit) => {
  if (u.startsWith("https://api.anthropic.com/")) {
    sent = { headers: init?.headers as Record<string, string>, body: String(init?.body) }
    return new Response(JSON.stringify({ content: [{ type: "text", text: "AtlasIntel, instituto fundado en Brasil, encabeza el ranking de precisión de Nate Silver tras tener el menor error medio en la elección presidencial de EE. UU. de 2024." }] }), { headers: { "content-type": "application/json" } })
  }
  return new Response(html, { headers: { "content-type": "text/html" } })
}) as typeof fetch
const ai = (await fetchPreview(OG, { summary: true })).body as Record<string, unknown>
console.log("  resumen IA (simulado):", ai.summary)
check("ai used", ai.summaryVia === "ia" && String(ai.summary).startsWith("AtlasIntel, instituto fundado en Brasil"), ai)
check("ai key in header only", sent.headers?.["x-api-key"] === "test-key" && !sent.body?.includes("test-key"))
check("ai gets article text, not boilerplate", !!sent.body?.includes("sete estados-pêndulo") && !sent.body?.includes("Publicidade"), sent.body?.slice(0, 300))
check("ai asked in Spanish", !!sent.body?.includes("español"))

// 6. AI failure falls back to the automatic summary
globalThis.fetch = (async (u: string) => u.startsWith("https://api.anthropic.com/") ? new Response("{}", { status: 529 }) : new Response(html, { headers: { "content-type": "text/html" } })) as typeof fetch
const fb = (await fetchPreview(OG, { summary: true })).body as Record<string, unknown>
check("ai failure → automatic", fb.summaryVia === "automatico" && String(fb.summary).startsWith("A AtlasIntel"), fb)
delete process.env.ANTHROPIC_API_KEY

// 7. summary=false keeps the fast head-only mode
const fast = (await fetchPreview(OG)).body as Record<string, unknown>
check("head-only has no summary", fast.summary === undefined && fast.title)

console.log(`${ok} passed, ${bad} failed`); if (bad) process.exit(1)
