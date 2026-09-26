/**
 * AI summaries with Claude (Anthropic Messages API), on the server only.
 * Needs ANTHROPIC_API_KEY in the host's environment variables (see .env.example);
 * ANTHROPIC_MODEL overrides the model. Returns null on any problem so callers can fall back.
 * The key never reaches the browser.
 */
import { SUMMARY_SYSTEM, parseAiAnswer, summaryUserMessage, type SummaryInput } from "../src/lib/summary-prompt"

const env = (k: string) => (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env?.[k]

export const aiEnabled = () => !!env("ANTHROPIC_API_KEY")

/** Spanish summary and headline for a card; null when the key is missing or Claude doesn't answer. */
export async function summarizeWithClaude(a: SummaryInput): Promise<{ summary: string; title: string | null } | null> {
  const key = env("ANTHROPIC_API_KEY"); if (!key || a.text.length < 200) return null
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 20000)
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal: ctrl.signal,
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: env("ANTHROPIC_MODEL") || "claude-haiku-4-5",
        max_tokens: 400,
        system: SUMMARY_SYSTEM,
        messages: [{ role: "user", content: summaryUserMessage(a) }],
      }),
    })
    if (!r.ok) return null
    const j = await r.json() as { content?: { type: string; text?: string }[] }
    const out = parseAiAnswer(j.content?.filter(c => c.type === "text").map(c => c.text).join(" "))
    return out.summary ? { summary: out.summary, title: out.title } : null
  } catch { return null } finally { clearTimeout(t) }
}
