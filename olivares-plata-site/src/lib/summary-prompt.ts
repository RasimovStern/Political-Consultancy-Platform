/**
 * The one instruction for AI summaries, shared by the server (Anthropic API) and the
 * in-page Claude call (artifact `sample`), so both write the same kind of summary.
 */
export type SummaryInput = { text: string; title?: string; outlet?: string; lang?: string }

export const SUMMARY_SYSTEM =
  "Eres editor de una consultora mexicana de opinión pública. Resumes notas de prensa para las tarjetas de la sección «Medios» de su sitio web. " +
  "Escribe SIEMPRE en español neutro de México, aunque la nota esté en portugués, inglés u otro idioma. " +
  "Tercera persona, tono informativo, sin opiniones ni adjetivos promocionales. " +
  "Usa solo datos que estén en el texto; conserva cifras, nombres propios y fechas tal como aparecen. " +
  "Ignora menús, anuncios, pies de foto y enlaces a otras notas si aparecen. " +
  "Responde únicamente con el resumen: 1 o 2 oraciones, máximo 230 caracteres, sin comillas, títulos ni prefijos."

export const MAX_TEXT = 12000

export const summaryUserMessage = (a: SummaryInput) =>
  `Medio: ${a.outlet || "desconocido"}\nTitular: ${a.title || ""}\nIdioma original: ${a.lang || "?"}\n\nTexto de la nota:\n${a.text.slice(0, MAX_TEXT)}`

/** Whole prompt for callers without a separate system prompt. */
export const summaryPrompt = (a: SummaryInput) => `${SUMMARY_SYSTEM}\n\n${summaryUserMessage(a)}`

/** Trims quotes/prefixes the model sometimes adds and caps the length. */
export function cleanSummary(s: string | undefined | null): string | null {
  const t = (s ?? "").replace(/\s+/g, " ").trim().replace(/^(resumen|summary)\s*:\s*/i, "").replace(/^["«“']|["»”']$/g, "").trim()
  if (t.length < 30) return null
  return t.length > 300 ? t.slice(0, t.lastIndexOf(" ", 297)) + "…" : t
}
