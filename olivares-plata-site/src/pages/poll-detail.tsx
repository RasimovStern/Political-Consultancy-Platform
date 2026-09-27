import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Check, Copy, FileDown } from "lucide-react"
import { Hero } from "@/components/hero"
import { Container } from "@/components/layout"
import { ChartBlock } from "@/components/charts/charts"
import { findPoll, allPolls } from "@/content/polls"
import { isDraft } from "@/content/drafts"
import type { Poll } from "@/content/types"
import { date } from "@/lib/format"
import { NotFound } from "@/pages/not-found"
import { WikiCard } from "@/components/wiki-card"
import { placeInfo } from "@/lib/wikipedia"

export function PollDetailPage() {
  const { slug } = useParams()
  const poll = findPoll(slug)
  if (!poll) return <NotFound />
  return (
    <>
      <Hero eyebrow={`Encuesta · ${date(poll.published, { month: "long", year: "numeric" })}`} title={poll.state} />
      {isDraft(poll) && (
        <div className="border-b border-gold/60 bg-gold/25">
          <Container className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <span><b>Borrador</b> importado de «{poll.fileName}». Solo se ve en este navegador; aún no está publicado.</span>
            <Link to="/admin" className="font-medium text-navy">Volver a Administración</Link>
          </Container>
        </div>)}
      <PollBody poll={poll} />
    </>
  )
}

/** Results + sidebar. Used by the public page and by the /admin preview. */
export function PollBody({ poll, preview = false }: { poll: Poll; preview?: boolean }) {
  const [copied, setCopied] = useState(false)

  const sourceLine = `${poll.source.outlet}, ${date(poll.published, { day: "numeric", month: "short", year: "numeric" })}`
  const citation = `${poll.title.replace(" | ", ", ")}. Publicada en ${poll.source.outlet}, ${date(poll.published)}.`
  const copy = async () => {
    try { await navigator.clipboard.writeText(citation); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { const el = document.getElementById("cita"); if (el) window.getSelection()?.selectAllChildren(el) }
  }
  const more = preview ? [] : allPolls().filter(p => p.slug !== poll.slug && p.state === poll.state).slice(0, 3)

  return (
    <>
      <Container className="grid gap-10 py-12 lg:grid-cols-[1fr_300px] lg:gap-14">
        <article className="grid min-w-0 content-start gap-12">
          <div className="grid gap-4">
            {!preview && <Link to="/encuestas" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-navy no-underline"><ArrowLeft size={15} />Todas las encuestas</Link>}
            <p className="m-0 max-w-[30ch] text-balance text-3xl font-semibold leading-tight tracking-[-.01em] md:text-4xl">{poll.headline}</p>
            <p className="m-0 text-sm text-ink-soft">{poll.source.detail}</p>
            {!poll.sample && (
              <div className="flex flex-wrap gap-2 lg:hidden">
                <a href="#ficha" onClick={e => { e.preventDefault(); document.getElementById("ficha")?.scrollIntoView({ behavior: "smooth" }) }}
                  className="rounded-xs border border-line-strong px-3.5 py-2 text-sm font-medium text-ink no-underline">Ficha técnica y cita</a>
                <span className="rounded-xs bg-navy/45 px-3.5 py-2 text-sm font-medium text-white">{poll.pdfUrl ? "PDF" : "PDF pronto"}</span>
              </div>)}
          </div>

          {poll.sample ? (
            <p className="rounded-2xl border border-dashed border-line-strong p-10 text-center text-ink-soft">Los resultados de esta encuesta se publicarán pronto.</p>
          ) : poll.sections.map(s => (
            <section key={s.title} className="grid gap-5" aria-labelledby={`s-${s.title}`}>
              <h2 id={`s-${s.title}`} className="m-0 flex items-center gap-3 text-sm font-semibold uppercase tracking-[.14em] text-ink-soft">
                <i className="h-[3px] w-6 rounded bg-gold" />{s.title}
              </h2>
              {s.blocks.map(b => <ChartBlock key={b.id} block={b} source={sourceLine} />)}
            </section>
          ))}
        </article>

        <aside className="grid content-start gap-6 lg:sticky lg:top-24 lg:self-start">
          {!poll.sample && (
            <>
              {poll.pdfUrl ? (
                <a href={poll.pdfUrl} target="_blank" rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3.5 text-[15px] font-semibold text-white no-underline">
                  <FileDown size={17} /> Descargar informe (PDF)
                </a>
              ) : (
                <p className="m-0 flex items-center gap-2 border-b border-line pb-3 text-sm text-ink-soft"><FileDown size={16} /> Informe PDF: pendiente</p>
              )}
              <section id="ficha" className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5">
                <h2 className="m-0 mb-3 text-base font-semibold">Ficha técnica</h2>
                <dl className="m-0 grid gap-2.5">
                  {poll.ficha.map(f => (
                    <div key={f.label} className="grid gap-0.5 border-b border-line pb-2.5 last:border-0 last:pb-0">
                      <dt className="text-xs text-ink-soft">{f.label}</dt>
                      <dd className={`m-0 font-mono text-[13px] ${f.value ? "" : "text-ink-soft/80 italic"}`}>{f.value ?? "Por confirmar"}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="rounded-2xl border border-line bg-surface p-5">
                <h2 className="m-0 mb-2 text-base font-semibold">Cómo citar</h2>
                <p id="cita" className="m-0 mb-3 text-sm leading-relaxed">{citation}</p>
                <button type="button" onClick={copy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-line-strong bg-transparent px-3 py-1.5 text-sm font-medium text-ink">
                  {copied ? <><Check size={14} /> Copiado</> : <><Copy size={14} /> Copiar cita</>}
                </button>
              </section>
              <nav aria-label="En esta encuesta" className="hidden rounded-2xl border border-line p-5 lg:block">
                <h2 className="m-0 mb-2 text-xs font-semibold uppercase tracking-[.14em] text-ink-soft">En esta encuesta</h2>
                <ul className="m-0 grid list-none gap-1.5 p-0 text-sm">
                  {poll.sections.flatMap(s => s.blocks).map(b => (
                    <li key={b.id}><a href={`#${b.id}`} onClick={e => { e.preventDefault(); document.getElementById(b.id)?.scrollIntoView({ behavior: "smooth" }) }}
                      className="line-clamp-1 text-ink no-underline hover:text-navy">{b.question}</a></li>))}
                </ul>
              </nav>
            </>
          )}
          {!poll.sample && !/^prueba/i.test(poll.state) && (
            <WikiCard id={poll.state} compact heading={`Sobre ${poll.state}`} load={() => placeInfo(poll.state, { country: "MX" })} />)}
          {more.length > 0 && <p className="text-sm">Más de {poll.state}: {more.map(m => <Link key={m.slug} to={`/encuestas/${m.slug}`}>{m.title}</Link>)}</p>}
        </aside>
      </Container>
    </>
  )
}
