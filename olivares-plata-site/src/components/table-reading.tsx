import { useState } from "react"
import { ChevronDown, Lightbulb, ScanSearch } from "lucide-react"
import type { TableReading } from "@/lib/dataset-import"
import { cn } from "@/lib/utils"

/**
 * «Cómo se entendió el archivo» for data tables and election files: the same shape as the survey reading
 * (summary, columns by role, what was assumed), so every upload explains itself the same way.
 */
export function TableReadingPanel({ reading, children }: { reading: TableReading; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section aria-label="Cómo se entendió el archivo" className="grid gap-5 border border-line bg-surface p-6">
      <div className="grid gap-2">
        <h3 className="m-0 flex items-center gap-2 text-lg font-semibold"><ScanSearch size={19} className="text-navy" />Cómo se entendió el archivo</h3>
        <p className="m-0 max-w-[80ch] text-[15px] leading-relaxed">{reading.summary}</p>
      </div>
      <div className={cn("grid gap-3 sm:grid-cols-2", reading.groups.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        {reading.groups.map((g, i) => (
          <div key={g.title} className={cn("grid content-start gap-2 border-t-2 pt-2.5", i === 0 ? "border-gold" : "border-line-strong")}>
            <span className="flex items-baseline justify-between gap-2"><b className="text-sm">{g.title}</b><span className="font-mono text-[11px] text-ink-soft">{g.note}</span></span>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {g.items.map(it => <li key={it.name} title={it.why} className="max-w-full truncate border border-line-strong px-1.5 py-0.5 font-mono text-[12px]">{it.name}</li>)}
            </ul>
          </div>))}
      </div>
      {reading.assumptions.length > 0 && (
        <div className="grid gap-2">
          <b className="flex items-center gap-1.5 text-sm"><Lightbulb size={15} className="text-[#A2461A]" />Supuestos y avisos</b>
          <ul className="m-0 grid gap-1.5 pl-5 text-sm leading-snug">{reading.assumptions.map(a => <li key={a}>{a}</li>)}</ul>
        </div>)}
      {children}
      <details open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)} className="border-t border-line pt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-navy">
          <ChevronDown size={15} className={cn("transition-transform", open && "rotate-180")} />Detalle por columna
        </summary>
        <table className="mt-3 w-full border-collapse text-sm">
          <tbody>{reading.groups.flatMap(g => g.items.map(it => (
            <tr key={g.title + it.name} className="align-top">
              <td className="border-b border-line py-2 pr-4 font-mono text-[12.5px]">{it.name}</td>
              <td className="whitespace-nowrap border-b border-line py-2 pr-4">{g.title}</td>
              <td className="border-b border-line py-2 text-ink-soft">{it.why}</td>
            </tr>)))}</tbody>
        </table>
      </details>
    </section>
  )
}
