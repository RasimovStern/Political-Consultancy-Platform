/**
 * AI summary of article text the admin pasted, written by Claude in Spanish.
 *  1. The site's endpoint POST /api/summarize (hosted site with ANTHROPIC_API_KEY).
 *  2. Inside the claude.ai artifact preview: the page's `sample` capability (the viewer's
 *     own Claude account, asked for consent on first use). Absent on the real site.
 * Returns null when neither is available; the caller keeps the automatic summary.
 */
import { parseAiAnswer, summaryPrompt, type SummaryInput } from "@/lib/summary-prompt"

export type AiResult = { summary: string; title: string | null; via: "servidor" | "claude-app" } | { summary: null; reason: string }

type Sample = (input: string, o?: { modelTier?: string; signal?: AbortSignal }) => Promise<{ text: string }>
const claudeRuntime = () => (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude

export async function aiSummarize(a: SummaryInput, signal?: AbortSignal): Promise<AiResult> {
  let reason = "La IA no está disponible aquí."
  try {
    const r = await fetch(`${import.meta.env?.BASE_URL ?? "/"}api/summarize`, {
      method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify(a),
    })
    const j = r.headers.get("content-type")?.includes("json") ? await r.json() : null
    if (r.ok && j?.summary) return { summary: j.summary, title: j.title ?? null, via: "servidor" }
    if (j?.error) reason = j.error
  } catch (e) { if ((e as Error).name === "AbortError") return { summary: null, reason: "cancelado" } }

  const rt = claudeRuntime()
  if (rt?.use) {
    try {
      const sample = await rt.use("sample") as Sample | null
      if (sample) {
        const { text } = await sample(summaryPrompt(a), { modelTier: "quick", signal })
        const out = parseAiAnswer(text); if (out.summary) return { summary: out.summary, title: out.title, via: "claude-app" }
      }
    } catch (e) {
      const code = (e as { code?: string }).code
      reason = code === "not_granted" ? "No se dio permiso para usar Claude en esta página." : code === "rate_limited" ? "Claude está ocupado; intente en un momento." : reason
    }
  }
  return { summary: null, reason }
}
