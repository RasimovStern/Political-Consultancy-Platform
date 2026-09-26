/**
 * POST /api/summarize {text, title?, outlet?, lang?} → {summary, summaryVia: "ia"} | {error, aiConfigured}
 * For article text the admin pasted (pages the server can't open: paywalls, bot blocks).
 */
import { MAX_TEXT } from "../src/lib/summary-prompt"
import { aiEnabled, summarizeWithClaude } from "./summarize-ai"
import { allowAi } from "./guard"

export const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }

export async function handleSummarize(req: Request): Promise<Response> {
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
  if (req.method !== "POST") return reply(405, { error: "Use POST." })
  if (!aiEnabled()) return reply(503, { error: "La IA no está configurada en el servidor (falta ANTHROPIC_API_KEY).", aiConfigured: false })
  if (!allowAi(req)) return reply(429, { error: "Demasiadas solicitudes de resumen. Intente más tarde.", aiConfigured: true })
  let b: { text?: unknown; title?: unknown; outlet?: unknown; lang?: unknown }
  try { const raw = await req.text(); if (raw.length > 200_000) return reply(413, { error: "Texto demasiado largo." }); b = JSON.parse(raw) } catch { return reply(400, { error: "JSON no válido." }) }
  const s = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n) : undefined
  const text = s(b.text, MAX_TEXT * 2)
  if (!text || text.trim().length < 200) return reply(400, { error: "Pegue al menos un párrafo de la nota." })
  const ai = await summarizeWithClaude({ text, title: s(b.title, 300), outlet: s(b.outlet, 100), lang: s(b.lang, 10) })
  return ai ? reply(200, { summary: ai.summary, title: ai.title, summaryVia: "ia" }) : reply(502, { error: "Claude no respondió. Se usa el resumen automático.", aiConfigured: true })
}
