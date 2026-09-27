import { useState } from "react"
import { AlertTriangle, CheckCircle2, ChevronDown, FileText, MinusCircle } from "lucide-react"
import type { Questionnaire, QuestionnaireMatch } from "@/lib/questionnaire"
import { cn } from "@/lib/utils"

/**
 * /admin: a Word questionnaire, read. On its own it shows every question with its options and items;
 * next to a base it shows which column each question landed on and anything that didn't fit.
 */
export function QuestionnaireCard({ q, match, onRemove }: { q: Questionnaire; match?: QuestionnaireMatch; onRemove: () => void }) {
  const [open, setOpen] = useState(!match)
  const numbered = q.units.filter(u => u.kind === "numbered")
  const other = q.units.filter(u => u.kind === "letter" && u.options.length)
  const warn = match?.rows.filter(r => r.status !== "ok") ?? []

  return (
    <section aria-labelledby="cuest" className="grid gap-5 border border-line bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1.5">
          <h3 id="cuest" className="m-0 flex items-center gap-2 text-lg font-semibold"><FileText size={19} className="text-navy" />Cuestionario: {q.title || q.fileName}</h3>
          <p className="m-0 text-[15px]">
            {numbered.length} preguntas numeradas{other.length ? `, ${other.length} de filtro o clasificación (${other.map(u => u.key).join(", ")})` : ""}
            {numbered.filter(u => u.items.length).length ? `, ${numbered.filter(u => u.items.length).length} baterías` : ""}
            {q.method ? ` · ${q.method}` : ""}{q.outlet ? ` · para ${q.outlet}` : ""}.
          </p>
          {match ? (
            <p className={cn("m-0 flex items-center gap-1.5 text-sm font-medium", warn.length ? "text-[#8A3A12]" : "text-[#1B6B3A]")}>
              {warn.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
              {match.matched} de {match.total} preguntas emparejadas con la base{warn.length ? ` · ${warn.length} para revisar` : ""}
            </p>
          ) : (
            <p className="m-0 text-sm text-ink-soft">Suba ahora la base (Excel o CSV) de esta encuesta: las gráficas usarán el texto de cada pregunta y las etiquetas de cada código.</p>
          )}
          {match?.notes.map(n => <p key={n} className="m-0 text-sm text-[#8A3A12]">{n}</p>)}
        </div>
        <button type="button" onClick={onRemove} className="cursor-pointer rounded-xs border border-line-strong bg-transparent px-3 py-1.5 text-sm text-ink">Quitar cuestionario</button>
      </div>

      {match && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="text-left">{["", "Base", "Cuestionario", "Pregunta", "Notas"].map(h => <th key={h} className="border-b border-line-strong py-2 pr-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{match.rows.map((r, i) => (
              <tr key={i} className="align-top">
                <td className="border-b border-line py-2 pr-2">{r.status === "ok" ? <CheckCircle2 size={15} className="text-[#1B6B3A]" aria-label="bien" /> : r.status === "aviso" ? <AlertTriangle size={15} className="text-[#A2461A]" aria-label="revisar" /> : <MinusCircle size={15} className="text-ink-soft" aria-label="sin pareja" />}</td>
                <td className="whitespace-nowrap border-b border-line py-2 pr-3 font-mono text-[12.5px]">{r.columns.length > 2 ? `${r.columns[0]}–${r.columns[r.columns.length - 1]}` : r.columns.join(" + ") || "—"}</td>
                <td className="border-b border-line py-2 pr-3 font-mono text-[12.5px]">{/^\d+$/.test(r.unit) ? `${r.unit}.` : r.unit}</td>
                <td className="min-w-[16rem] border-b border-line py-2 pr-3">{r.question}</td>
                <td className={cn("min-w-[12rem] border-b border-line py-2 pr-3", r.status === "ok" ? "text-ink-soft" : "text-[#8A3A12]")}>{r.detail}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}

      <details open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)} className="border-t border-line pt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-navy">
          <ChevronDown size={15} className={cn("transition-transform", open && "rotate-180")} />Ver el cuestionario completo
        </summary>
        <ol className="m-0 mt-4 grid list-none gap-4 p-0">
          {q.units.filter(u => u.kind !== "named" || u.options.length).map(u => (
            <li key={u.kind + u.key} className="grid gap-1.5 md:grid-cols-[5.5rem_1fr] md:gap-3">
              <span className="break-all font-mono text-sm text-ink-soft">{/^\d+$/.test(u.key) ? `${u.key}.` : u.key}</span>
              <div className="grid gap-1.5">
                <span className="font-medium leading-snug">{u.text}</span>
                {u.open && <span className="text-[13px] text-ink-soft">Respuesta abierta</span>}
                {u.numeric && !u.options.length && <span className="text-[13px] text-ink-soft">Número (se anota directo)</span>}
                {u.items.length > 0 && <span className="text-[13px] text-ink-soft">Reactivos: {u.items.join(" · ")}</span>}
                {u.options.length > 0 && (
                  <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                    {u.options.map(o => <li key={o.code} className={cn("border px-1.5 py-0.5 text-[12.5px]", o.legend ? "border-dashed border-line-strong text-ink-soft" : "border-line-strong")}><span className="font-mono">{o.code}</span> {o.label}</li>)}
                  </ul>)}
                {u.notes.length > 0 && <span className="text-[13px] text-[#8A3A12]">{u.notes.join("; ")}</span>}
              </div>
            </li>))}
        </ol>
      </details>
    </section>
  )
}
