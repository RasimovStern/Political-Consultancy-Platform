import { Fragment, useEffect, useState } from "react"
import { BookOpen, ExternalLink, Users } from "lucide-react"
import type { WikiInfo } from "@/lib/wikipedia"
import { cn } from "@/lib/utils"

/**
 * Shows facts from Wikidata and the Wikipedia summary. `load` runs once per `id`.
 * Hides itself when nothing comes back (offline, blocked, not found) unless `showEmpty`.
 */
export function WikiCard({ id, load, compact = false, showEmpty = false, className, heading }: {
  id: string; load: () => Promise<WikiInfo | null>; compact?: boolean; showEmpty?: boolean; className?: string
  /** Section heading shown only when there is something to show. */
  heading?: string
}) {
  const [state, setState] = useState<{ id: string; info: WikiInfo | null; done: boolean }>({ id, info: null, done: false })
  useEffect(() => {
    let alive = true
    setState({ id, info: null, done: false })
    load().then(info => { if (alive) setState({ id, info, done: true }) }, () => { if (alive) setState({ id, info: null, done: true }) })
    return () => { alive = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const { info, done } = state
  if (!done) return (
    <div className={cn("grid gap-2 border border-line bg-surface p-4", className)} aria-busy="true">
      <span className="h-4 w-40 animate-pulse bg-line" /><span className="h-3 w-full animate-pulse bg-line" /><span className="h-3 w-3/4 animate-pulse bg-line" />
    </div>)
  if (!info) return showEmpty ? (
    <p className={cn("m-0 border border-dashed border-line-strong p-4 text-sm text-ink-soft", className)}>
      No se pudo consultar Wikipedia (sin conexión, bloqueado en esta vista previa, o sin resultados).
    </p>) : null

  const pop = info.population
  const card = (
    <article className={cn("grid gap-3 border border-line bg-surface p-4", className)}>
      <div className="flex gap-3">
        {info.image && <img src={info.image} alt="" className={cn("flex-none object-cover", compact ? "size-14" : "size-20")} loading="lazy" />}
        <div className="grid min-w-0 content-start gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[.12em] text-ink-soft"><BookOpen size={12} />Wikipedia</span>
          <h4 className="m-0 text-base font-semibold leading-tight">{info.title}</h4>
          {info.description && <span className="text-[13px] text-ink-soft">{info.description}</span>}
        </div>
      </div>
      {pop && (
        <p className="m-0 flex items-baseline gap-2">
          <Users size={15} className="flex-none translate-y-0.5 text-navy" />
          <span className="text-xl font-semibold tabular-nums">{pop.value.toLocaleString("es-MX")}</span>
          <span className="text-[13px] text-ink-soft">habitantes{pop.year ? ` (${pop.year})` : ""}</span>
        </p>)}
      {info.facts.length > 0 && (
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
          {info.facts.map(f => (<Fragment key={f.label}><dt className="text-ink-soft">{f.label}</dt>
            <dd className="m-0 min-w-0 break-words">{f.label === "Sitio web" ? <a href={f.value} target="_blank" rel="noreferrer" className="text-navy">{f.value.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a> : f.value}</dd></Fragment>))}
        </dl>)}
      {!compact && info.extract && <p className="m-0 line-clamp-5 text-[13px] leading-relaxed text-ink">{info.extract}</p>}
      <p className="m-0 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-ink-soft">
        <span>Datos: Wikidata (CC0) · Texto: Wikipedia (CC BY-SA 4.0)</span>
        {info.url && <a href={info.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-navy">Leer en Wikipedia <ExternalLink size={11} /></a>}
      </p>
    </article>
  )
  return heading ? (
    <section aria-label={heading} className="grid gap-2">
      <h2 className="m-0 text-xs font-semibold uppercase tracking-[.14em] text-ink-soft">{heading}</h2>{card}
    </section>) : card
}
