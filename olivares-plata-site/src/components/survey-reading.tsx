import { useState } from "react"
import { ChevronDown, Download, Lightbulb, ListChecks, ScanSearch, ShieldAlert } from "lucide-react"
import type { SheetIn } from "@/lib/survey-import"
import type { ColumnReading, Reading, Role } from "@/lib/survey-interpreter"
import { buildCompletionBook } from "@/lib/codebook-template"
import { cn } from "@/lib/utils"
import { saveFile } from "@/lib/save-file"

/** How each role is named for staff, and in which group it is listed. */
const ROLE: Record<Role, { label: string; group: "results" | "profile" | "ficha" | "skip" | "pii" }> = {
  question: { label: "Pregunta", group: "results" },
  battery: { label: "Batería", group: "results" },
  "coded-open": { label: "Abierta codificada", group: "results" },
  open: { label: "Abierta (texto)", group: "results" },
  demographic: { label: "Perfil", group: "profile" },
  age: { label: "Edad", group: "profile" },
  geo: { label: "Geografía", group: "profile" },
  weight: { label: "Ponderador", group: "ficha" },
  date: { label: "Fecha", group: "ficha" },
  id: { label: "Folio", group: "skip" },
  constant: { label: "Constante", group: "skip" },
  ignored: { label: "Sin usar", group: "skip" },
  pii: { label: "Dato personal", group: "pii" },
}
const GROUPS = [
  { key: "results", title: "Resultados", note: "se grafican" },
  { key: "profile", title: "Perfil de la muestra", note: "quién respondió" },
  { key: "ficha", title: "Ficha técnica", note: "fechas y ponderación" },
  { key: "skip", title: "No se usan", note: "folios y constantes" },
  { key: "pii", title: "Datos personales", note: "excluidos" },
] as const

/**
 * /admin: what the interpreter understood from a raw base, before any chart.
 * Summary sentence, columns grouped by role, the assumptions to confirm, what is still missing,
 * and the "libro para completar" that turns the assumptions into certainties.
 */
export function SurveyReading({ reading, datos, fileName }: { reading: Reading; datos: SheetIn | undefined; fileName: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const by = (g: string) => reading.columns.filter(c => ROLE[c.role].group === g)

  const download = async () => {
    if (!datos) return
    setBusy(true)
    try {
      const XLSX = await import("@e965/xlsx")
      const wb = XLSX.utils.book_new()
      for (const s of buildCompletionBook(reading, datos)) {
        const ws = XLSX.utils.aoa_to_sheet(s.rows)
        ws["!cols"] = s.rows[0].map((_, i) => ({ wch: s.sheet === "Datos" ? 10 : i === 1 ? 60 : i === 2 ? 34 : 16 }))
        XLSX.utils.book_append_sheet(wb, ws, s.sheet)
      }
      const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer
      await saveFile(fileName.replace(/^(?=[a-f]*\d)[0-9a-f]{8}-/i, "").replace(/\.(xlsx|xls|csv)$/i, "") + "_para_completar.xlsx",
        new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
    } finally { setBusy(false) }
  }

  return (
    <section aria-labelledby="lectura" className="grid gap-6 border border-line bg-surface p-6">
      <div className="grid gap-2">
        <h3 id="lectura" className="m-0 flex items-center gap-2 text-lg font-semibold"><ScanSearch size={19} className="text-navy" />Cómo se entendió el archivo</h3>
        <p className="m-0 max-w-[75ch] text-[15px] leading-relaxed">{reading.summary}</p>
        {reading.weight && (
          <p className="m-0 font-mono text-xs text-ink-soft">
            Ponderador {reading.weight.column}: de {reading.weight.min.toLocaleString("es-MX", { maximumFractionDigits: 2 })} a {reading.weight.max.toLocaleString("es-MX", { maximumFractionDigits: 2 })} ·
            muestra efectiva ≈ {Math.round(reading.weight.nEff).toLocaleString("es-MX")} de {reading.respondents.toLocaleString("es-MX")} (Kish)
          </p>)}
      </div>

      {/* Columns by role */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {GROUPS.map(g => {
          const cols = by(g.key); if (!cols.length) return null
          return (
            <div key={g.key} className={cn("grid content-start gap-2 border-t-2 pt-2.5", g.key === "pii" ? "border-[#B3261E]" : g.key === "results" ? "border-gold" : "border-line-strong")}>
              <span className="flex items-baseline justify-between gap-2">
                <b className="text-sm">{g.title}</b><span className="font-mono text-[11px] text-ink-soft">{g.note}</span>
              </span>
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {chips(cols).map(ch => (
                  <li key={ch.name} title={ch.reason}
                    className={cn("border px-1.5 py-0.5 font-mono text-[12px]", g.key === "pii" ? "border-[#B3261E]/50 text-[#8C1D18] line-through" : "border-line-strong")}>
                    {ch.name}{ch.tag && <span className="ml-1 text-ink-soft">{ch.tag}</span>}
                  </li>))}
              </ul>
            </div>
          )
        })}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {reading.assumptions.length > 0 && (
          <div className="grid content-start gap-2">
            <b className="flex items-center gap-1.5 text-sm"><Lightbulb size={15} className="text-[#A2461A]" />Supuestos: confírmelos</b>
            <ul className="m-0 grid gap-1.5 pl-5 text-sm leading-snug">{reading.assumptions.map(a => <li key={a}>{a}</li>)}</ul>
          </div>)}
        <div className="grid content-start gap-2">
          <b className="flex items-center gap-1.5 text-sm"><ListChecks size={15} className="text-navy" />Falta para publicar</b>
          <ul className="m-0 grid gap-1.5 pl-5 text-sm leading-snug">{reading.pending.map(a => <li key={a}>{a}</li>)}</ul>
          {datos && (
            <div className="mt-2 grid gap-1.5 border-l-[3px] border-navy bg-navy/5 px-3.5 py-3">
              <button type="button" onClick={download} disabled={busy}
                className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-xs border-0 bg-navy px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                <Download size={15} />{busy ? "Preparando…" : "Descargar libro para completar"}
              </button>
              <span className="text-[13px] text-ink-soft">La misma base con las hojas Ficha, Preguntas y Etiquetas ya prellenadas con lo que se entendió. Escriba textos y etiquetas y súbala de nuevo{by("pii").length ? "; los datos personales ya no van incluidos" : ""}.</span>
            </div>)}
        </div>
      </div>

      {by("pii").length > 0 && (
        <p className="m-0 flex gap-2 text-[13px] text-[#8C1D18]"><ShieldAlert size={15} className="mt-0.5 flex-none" />
          {by("pii").map(c => c.name).join(", ")}: datos personales de las personas entrevistadas. Nunca se muestran ni se publican.</p>)}

      <details open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)} className="border-t border-line pt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-navy">
          <ChevronDown size={15} className={cn("transition-transform", open && "rotate-180")} />Detalle por columna ({reading.columns.length})
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="text-left">{["Columna", "Se usa como", "Respuestas", "Por qué"].map(h => <th key={h} className="border-b border-line-strong py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{reading.columns.map(c => (
              <tr key={c.index} className="align-top">
                <td className="border-b border-line py-2 pr-4 font-mono">{c.name}</td>
                <td className="whitespace-nowrap border-b border-line py-2 pr-4">{ROLE[c.role].label}</td>
                <td className="border-b border-line py-2 pr-4 font-mono text-[12px] text-ink-soft">{codesText(c)}</td>
                <td className="border-b border-line py-2 pr-4 text-ink-soft">{c.reason}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

/** Batteries collapse to one chip (P5A–D); the rest show their name. */
function chips(cols: ColumnReading[]) {
  const out: { name: string; reason: string; tag?: string }[] = []
  for (const c of cols) {
    if (c.role === "battery") {
      if (out.some(o => o.name.startsWith(c.battery!) && o.tag === "batería")) continue
      const items = cols.filter(x => x.battery === c.battery)
      out.push({ name: `${items[0].name}–${items[items.length - 1].name.slice(c.battery!.length)}`, reason: c.reason, tag: "batería" })
    } else out.push({ name: c.name, reason: c.reason, tag: c.role === "coded-open" ? "abierta" : c.role === "open" ? "texto" : undefined })
  }
  return out
}

function codesText(c: ColumnReading) {
  if (!c.codes) return ""
  const list = c.codes.map(k => (k.label ? `${k.code}=${k.label}${k.inferred ? "*" : ""}` : k.missing ? `${k.code}=NS/NC` : k.code))
  return list.length > 12 ? `${list.slice(0, 12).join(" · ")} …` : list.join(" · ")
}
