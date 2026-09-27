import { useMemo, useState, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { ArrowRight, Clock, MapPin, Search, Upload } from "lucide-react"
import { Hero } from "@/components/hero"
import { Container } from "@/components/layout"
import { allPolls } from "@/content/polls"
import { isDraft } from "@/content/drafts"
import { PARTIES, type Poll, type Topic } from "@/content/types"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"

const TOPICS: ("Todas" | Topic)[] = ["Todas", "Electoral", "Aprobación", "Agenda pública"]

function CardShell({ pending, to, label, children }: { pending: boolean; to: string; label: string; children: ReactNode }) {
  return pending
    ? <article aria-label={label} className="flex flex-col gap-4 rounded-2xl border border-dashed border-line-strong bg-ground p-5 text-ink md:p-6">{children}</article>
    : <Link to={to} className="group flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 text-ink no-underline transition-colors hover:border-ink md:p-6">{children}</Link>
}

export function PollCard({ p }: { p: Poll }) {
  const max = Math.max(1, ...p.preview.map(r => r.value))
  // Announced but unpublished polls (sample) are not links: nothing to read yet.
  const pending = !!p.sample && !isDraft(p)
  return (
    <CardShell pending={pending} to={`/encuestas/${p.slug}`} label={`${p.title}: resultados pendientes`}>
      <div className="flex items-center justify-between font-mono text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-navy"><MapPin size={13} />{p.state}</span>
        <span className="flex items-center gap-2">
          {isDraft(p) && <span className="rounded-xs bg-gold px-1.5 py-0.5 font-sans text-[11px] font-semibold text-night">Borrador</span>}
          <time dateTime={p.published}>{date(p.published, { month: "short", year: "numeric" })}</time>
        </span>
      </div>
      <h3 className="m-0 text-xl font-semibold leading-snug">{p.title.split(" | ")[0]}{p.title.includes(" | ") && <> <span className="whitespace-nowrap text-ink-soft">| {p.title.split(" | ")[1]}</span></>}</h3>
      <p className={cn("m-0 text-[15px]", p.sample ? "text-ink-soft" : "text-ink")}>{p.headline}</p>
      {p.preview.length > 0 && (
        <ul className="m-0 grid list-none gap-2 p-0">
          {p.preview.map(r => (
            <li key={r.label} className="grid grid-cols-[5.5rem_1fr_3ch] items-center gap-3 text-sm">
              <span className="font-medium">{r.label}</span>
              <span className="block h-2.5 rounded-r-[3px]" style={{ width: `${(r.value / max) * 100}%`, background: r.party ? PARTIES[r.party].color : "var(--color-navy)" }} />
              <span className="font-mono font-semibold tabular-nums">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-sm">
        {pending
          ? <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[.08em] text-ink-soft"><Clock size={13} />En preparación</span>
          : <span className="text-ink-soft">{isDraft(p) ? "Solo visible en este navegador" : p.source.outlet}</span>}
        {!pending && <span className="inline-flex items-center gap-1 font-medium text-navy">Ver encuesta <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" /></span>}
      </div>
    </CardShell>
  )
}

/** Remount when the query changes, so menu links like ?tema=Electoral reset the filters. */
export function PollsPage() {
  const { search } = useLocation()
  return <PollsView key={search} />
}

function PollsView() {
  const POLLS = useMemo(() => allPolls(), [])
  const [params] = useSearchParams()
  const initialTopic = TOPICS.find(t => t === params.get("tema")) ?? "Todas"
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(initialTopic)
  const [state, setState] = useState(params.get("estado") ?? "Todos")
  const [year, setYear] = useState("Todos")
  const [q, setQ] = useState("")
  const states = ["Todos", ...[...new Set(POLLS.map(p => p.state))].sort((a, b) => a.localeCompare(b, "es"))]
  const years = ["Todos", ...new Set(POLLS.map(p => p.published.slice(0, 4)))]

  const list = useMemo(() => POLLS.filter(p =>
    (topic === "Todas" || p.topic === topic) && (state === "Todos" || p.state === state) &&
    (year === "Todos" || p.published.startsWith(year)) &&
    (p.title + " " + p.state).toLowerCase().includes(q.trim().toLowerCase()))
    // Published results first, announced ones after (each group keeps newest first).
    .sort((a, b) => Number(!!a.sample && !isDraft(a)) - Number(!!b.sample && !isDraft(b))), [topic, state, year, q])
  const filtered = topic !== "Todas" || state !== "Todos" || year !== "Todos" || q !== ""

  return (
    <>
      <Hero eyebrow="Encuestas publicadas" title="Encuestas" />
      <Container className="grid gap-10 py-14 lg:grid-cols-[260px_1fr]">
        <aside aria-label="Filtros" className="grid content-start gap-6 lg:sticky lg:top-24 lg:self-start">
          <label className="flex items-center gap-2 rounded-xs border border-line-strong bg-surface px-3.5">
            <Search size={16} className="text-ink-soft" />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por estado o tema"
              className="w-full border-0 bg-transparent py-2.5 text-[15px] text-ink outline-none" />
          </label>
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="mb-2 font-mono text-xs uppercase tracking-[.14em] text-ink-soft">Tema</legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map(t => (
                <button key={t} type="button" aria-pressed={t === topic} onClick={() => setTopic(t)}
                  className={cn("cursor-pointer rounded-xs border px-3.5 py-1.5 text-sm font-medium",
                    t === topic ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}>{t}</button>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <label className="grid gap-1.5 text-sm"><span className="font-mono text-xs uppercase tracking-[.14em] text-ink-soft">Estado</span>
              <select value={state} onChange={e => setState(e.target.value)} className="rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-[15px] text-ink">
                {states.map(s => <option key={s}>{s}</option>)}</select></label>
            <label className="grid gap-1.5 text-sm"><span className="font-mono text-xs uppercase tracking-[.14em] text-ink-soft">Año</span>
              <select value={year} onChange={e => setYear(e.target.value)} className="rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-[15px] text-ink">
                {years.map(y => <option key={y}>{y}</option>)}</select></label>
          </div>
          {filtered && <button type="button" onClick={() => { setTopic("Todas"); setState("Todos"); setYear("Todos"); setQ("") }}
            className="w-fit cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-navy underline underline-offset-4">Limpiar filtros</button>}
        </aside>

        <section aria-live="polite" aria-label="Resultados" className="grid content-start gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-ink-soft">{list.length} {list.length === 1 ? "encuesta" : "encuestas"}</p>
            <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy">
              <Upload size={14} /> Subir encuesta desde Excel (equipo)
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {list.length ? list.map(p => <PollCard key={p.slug} p={p} />) : (
              <p className="col-span-full rounded-2xl border border-dashed border-line-strong p-10 text-center text-ink-soft">
                No hay encuestas{state !== "Todos" ? ` para ${state}` : ""}{year !== "Todos" ? ` en ${year}` : ""}. Pruebe con otros filtros.
              </p>)}
          </div>
        </section>
      </Container>
    </>
  )
}
