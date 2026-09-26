import { readFileSync } from "node:fs"
import { handleSummarize } from "../server/summarize-text"
import { fetchPreview } from "../server/fetch-preview"
import { cleanSummary, parseAiAnswer, summaryPrompt } from "../src/lib/summary-prompt"

let ok = 0, bad = 0
const check = (name: string, cond: unknown, got?: unknown) => { if (cond) ok++; else { bad++; console.log("✗", name, JSON.stringify(got)?.slice(0, 600) ?? "") } }
const OG = "https://oglobo.globo.com/blogs/pulso/post/2025/02/brasileira-atlasintel-lidera-ranking-de-institutos-de-pesquisa-do-fundador-do-fivethirtyeight.ghtml"
const html = readFileSync("test/fixtures/oglobo-atlasintel.html", "utf8")
const TEXT = [...html.matchAll(/<p class="content-text__container">([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<[^>]+>/g, "")).join("\n\n")
const post = (body: unknown, headers: Record<string, string> = {}) => new Request("https://olivaresplata.com.mx/api/summarize", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) })
const ES = "AtlasIntel, instituto fundado en Brasil, encabeza el ranking de precisión de Nate Silver tras el menor error medio en la elección de EE. UU. de 2024."
let claudeCalls = 0, lastBody = "", answer = `Resumen: «${ES}»`
globalThis.fetch = (async (u: string, init?: RequestInit) => {
  if (u.startsWith("https://api.anthropic.com/")) { claudeCalls++; lastBody = String(init?.body); return new Response(JSON.stringify({ content: [{ type: "text", text: answer }] }), { headers: { "content-type": "application/json" } }) }
  return new Response(html, { headers: { "content-type": "text/html" } })
}) as typeof fetch

// Prompt and clean-up
check("prompt asks Spanish even for Portuguese", /SIEMPRE en español/.test(summaryPrompt({ text: "x" })))
check("clean strips prefix and quotes", cleanSummary(`Resumen: «${ES}»`) === ES, cleanSummary(`Resumen: «${ES}»`))
check("clean rejects too short", cleanSummary("Ok.") === null)

// /api/summarize without a key
delete process.env.ANTHROPIC_API_KEY
let r = await handleSummarize(post({ text: TEXT }))
check("no key → 503 aiConfigured:false", r.status === 503 && (await r.json()).aiConfigured === false)

process.env.ANTHROPIC_API_KEY = "k"; process.env.AI_MAX_PER_HOUR = "3"
r = await handleSummarize(post({ text: TEXT, title: "Brasileira AtlasIntel lidera ranking", outlet: "O Globo", lang: "pt" }, { "x-forwarded-for": "1.1.1.1" }))
const j = await r.json()
check("key → 200 Spanish summary", r.status === 200 && j.summary === ES && j.summaryVia === "ia", j)
check("article text reaches Claude", lastBody.includes("sete estados-pêndulo") && lastBody.includes("O Globo"))
check("GET refused", (await handleSummarize(new Request("https://olivaresplata.com.mx/api/summarize"))).status === 405)
check("short text refused", (await handleSummarize(post({ text: "hola" }, { "x-forwarded-for": "1.1.1.2" }))).status === 400)
check("other website refused", (await handleSummarize(post({ text: TEXT }, { origin: "https://evil.example", "x-forwarded-for": "1.1.1.3" }))).status === 429)
check("bad JSON", (await handleSummarize(new Request("https://olivaresplata.com.mx/api/summarize", { method: "POST", body: "{" }))).status === 400)
const before = claudeCalls
for (let i = 0; i < 3; i++) await handleSummarize(post({ text: TEXT }, { "x-forwarded-for": "9.9.9.9" }))
const limited = await handleSummarize(post({ text: TEXT }, { "x-forwarded-for": "9.9.9.9" }))
check("rate limit per IP", limited.status === 429 && claudeCalls - before === 3, { status: limited.status, calls: claudeCalls - before })

// Link endpoint: AI by default, guard falls back to automatic, flag reported
const a = (await fetchPreview(OG, { summary: true })).body as Record<string, unknown>
check("link → AI summary in Spanish", a.summaryVia === "ia" && a.summary === ES && a.aiConfigured === true, a)
const g = (await fetchPreview(OG, { summary: true, ai: false })).body as Record<string, unknown>
check("guard refused → automatic", g.summaryVia === "automatico" && String(g.summary).startsWith("A AtlasIntel"), g)
delete process.env.ANTHROPIC_API_KEY
const n = (await fetchPreview(OG, { summary: true })).body as Record<string, unknown>
check("no key → automatic + aiConfigured false", n.summaryVia === "automatico" && n.aiConfigured === false, n)

// Spanish headline written with the summary (JSON answer)
const TIT = "AtlasIntel lidera el ranking de precisión de Nate Silver"
check("prompt asks for a Spanish headline as JSON", /titular/.test(summaryPrompt({ text: "x" })) && /JSON/.test(summaryPrompt({ text: "x" })))
const pj = parseAiAnswer(`{"titular": "«${TIT}».", "resumen": "${ES}"}`)
check("JSON answer → headline and summary", pj.title === TIT && pj.summary === ES, pj)
check("JSON inside extra text still read", parseAiAnswer(`Aquí está:\n{"titular":"${TIT}","resumen":"${ES}"}`).title === TIT)
check("plain answer → summary only", parseAiAnswer(`Resumen: «${ES}»`).title === null && parseAiAnswer(`Resumen: «${ES}»`).summary === ES)
process.env.ANTHROPIC_API_KEY = "k"; answer = JSON.stringify({ titular: TIT, resumen: ES })
const t = (await fetchPreview(OG + "?v=2", { summary: true })).body as Record<string, unknown>
check("link → Spanish headline next to the original", t.aiTitle === TIT && /Brasileira AtlasIntel/.test(String(t.title)) && t.summary === ES && typeof t.image === "string", t)
r = await handleSummarize(post({ text: TEXT }, { "x-forwarded-for": "7.7.7.7" }))
const pt = await r.json()
check("pasted text → headline too", pt.title === TIT && pt.summary === ES, pt)
delete process.env.ANTHROPIC_API_KEY

console.log(`${ok} passed, ${bad} failed`); if (bad) process.exit(1)
