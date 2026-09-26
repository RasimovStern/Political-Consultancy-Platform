import type { Poll } from "./types"
import { SONORA_2026_07 } from "./sonora-2026-07"
import { getDrafts } from "./drafts"

// Placeholder cards from the Figma (titles only). No numbers are invented for them.
const pending = (slug: string, state: string, title: string, published: string): Poll => ({
  slug, state, title, topic: "Electoral", published, sample: true,
  headline: "Resultados pendientes de publicar.",
  source: { outlet: "Olivares Plata Consultores", detail: "" }, ficha: [], sections: [], preview: [],
})

export const POLLS: Poll[] = [
  SONORA_2026_07,
  pending("edomex-agosto-2026", "Estado de México", "Encuesta Edomex | Agosto 2026", "2026-08-01"),
  pending("sinaloa-mayo-2026", "Sinaloa", "Encuesta Sinaloa | Mayo 2026", "2026-05-01"),
  pending("michoacan-mayo-2026", "Michoacán", "Encuesta Michoacán | Mayo 2026", "2026-05-01"),
  pending("durango-mayo-2026", "Durango", "Encuesta Durango | Mayo 2026", "2026-05-01"),
].sort((a, b) => b.published.localeCompare(a.published))

/** Published polls plus this browser's drafts from /admin (drafts first, marked as such). */
export const allPolls = (): Poll[] => [...getDrafts(), ...POLLS.filter(p => !getDrafts().some(d => d.slug === p.slug))]
export const findPoll = (slug?: string) => allPolls().find(p => p.slug === slug)
