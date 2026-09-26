export type PartyKey = "pan" | "pri" | "prd" | "pvem" | "pt" | "mc" | "morena" | "otro" | "nosabe" | "ninguno" | "nulo"

export const PARTIES: Record<PartyKey, { short: string; name: string; color: string; neutral?: boolean }> = {
  pan: { short: "PAN", name: "Partido Acción Nacional", color: "var(--color-pan)" },
  pri: { short: "PRI", name: "Partido Revolucionario Institucional", color: "var(--color-pri)" },
  prd: { short: "PRD", name: "Partido de la Revolución Democrática", color: "var(--color-prd)" },
  pvem: { short: "PVEM", name: "Partido Verde Ecologista de México", color: "var(--color-pvem)" },
  pt: { short: "PT", name: "Partido del Trabajo", color: "var(--color-pt)" },
  mc: { short: "MC", name: "Movimiento Ciudadano", color: "var(--color-mc)" },
  morena: { short: "Morena", name: "Morena", color: "var(--color-morena)" },
  otro: { short: "Otro", name: "Otro partido", color: "var(--color-otro)", neutral: true },
  nosabe: { short: "No sabe", name: "No sabe", color: "var(--color-nosabe)", neutral: true },
  ninguno: { short: "Ninguno", name: "Ninguno", color: "var(--color-ninguno)", neutral: true },
  nulo: { short: "Nulo", name: "Voto nulo", color: "var(--color-nulo)", neutral: true },
}

export type Row = { label: string; value: number; party?: PartyKey }

export type Block =
  | { kind: "party-bars"; id: string; question: string; rows: Row[] }            // vertical, DW style
  | { kind: "party-hbars"; id: string; question: string; rows: Row[] }           // horizontal, party colours
  | { kind: "careos"; id: string; question: string; panels: { title: string; rows: Row[] }[] }
  | { kind: "rank"; id: string; question: string; panels: { title: string; base?: string; rows: Row[] }[] }
  | { kind: "split"; id: string; question: string; rows: (Row & { tone: "a" | "b" | "c" | "neutral" })[]; flag?: string; pending?: boolean }
  | { kind: "balance"; id: string; question: string; rows: { name: string; pos: number; neg: number; nsnc: number }[]; posLabel?: string; negLabel?: string }
  // From interpreted microdata (/admin): answers in questionnaire order ("code") or by size ("value")
  | { kind: "dist"; id: string; question: string; order: "code" | "value"; rows: (Row & { missing?: boolean })[]; quotes?: string[]; pending?: boolean }
  // A battery: several items asked with the same options, one 100% row per item
  | { kind: "stack"; id: string; question: string; legend: { label: string; missing?: boolean }[]; rows: { label: string; values: number[] }[]; pending?: boolean }
  // Sample profile: small panels (sex, age groups, schooling, municipalities…)
  | { kind: "profile"; id: string; question: string; panels: { title: string; rows: (Row & { missing?: boolean })[]; note?: string }[] }
  // General data (e.g. World Bank / INEGI tables imported in /admin)
  | { kind: "line"; id: string; question: string; unit?: string; format?: "pct"; x: string[]; series: { label: string; values: (number | null)[]; color?: string }[]; source?: string }
  | { kind: "values"; id: string; question: string; unit?: string; format?: "pct"; rows: { label: string; value: number; highlight?: boolean; color?: string; note?: string }[]; source?: string }

export type Section = { title: string; lede?: string; blocks: Block[] }

export type Topic = "Electoral" | "Aprobación" | "Agenda pública"

export type Poll = {
  slug: string
  state: string
  title: string
  topic: Topic
  published: string          // YYYY-MM-DD
  headline: string
  source: { outlet: string; detail: string }
  ficha: { label: string; value?: string }[]  // value undefined = por confirmar
  pdfUrl?: string
  sections: Section[]
  sample?: boolean           // true = placeholder content, not a real study
  preview: Row[]             // top results shown on the list card
}
