import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type SVGProps } from "react"
import { Link, NavLink } from "react-router-dom"
import { ArrowRight, ExternalLink, MapPin, Newspaper, PlayCircle, Plus } from "lucide-react"
import { PressCard } from "@/components/press-card"
import { allPress } from "@/content/press"
import { Hero } from "@/components/hero"
import { ADDRESS, Container } from "@/components/layout"
import CombinedFeaturedSection from "@/components/ui/combined-featured-section"
import { IconAnalisis, IconDatos, IconEncuestas, IconEstrategia, IconMedios, IconMensaje, IconMonitoreo, IconOpinion } from "@/components/practice-icons"
import { cn } from "@/lib/utils"

type Practice = { title: string; text: string; Icon: (p: SVGProps<SVGSVGElement>) => ReactNode }
type PracticeGroup = { id: string; name: string; lead: string; items: Practice[] }

// The three practices of the nav menu (anchors: /practicas#encuestas …). Descriptions restate the firm's own
// service lines (nav, Figma, PRODUCT.md); final wording pending from the client.
const PRACTICE_GROUPS: PracticeGroup[] = [
  { id: "encuestas", name: "Encuestas", lead: "Estudios de opinión estatales y nacionales.", items: [
    { title: "Encuestas estatales", Icon: IconEncuestas, text: "Intención de voto, aprobación y agenda pública, estado por estado." },
    { title: "Opinión pública", Icon: IconOpinion, text: "Qué piensa la ciudadanía de su gobierno, sus servicios y los temas del momento." },
    { title: "Datos y reportes", Icon: IconDatos, text: "Resultados legibles: ficha técnica, gráficas e informe de cada estudio." },
  ] },
  { id: "estrategia", name: "Estrategia política", lead: "Lectura del contexto y rutas de decisión.", items: [
    { title: "Estrategia electoral", Icon: IconEstrategia, text: "Rutas de decisión para una campaña, a partir del contexto y del electorado." },
    { title: "Análisis de contexto", Icon: IconAnalisis, text: "Lectura del escenario político, sus actores y sus riesgos, para decidir a tiempo." },
  ] },
  { id: "comunicacion", name: "Comunicación", lead: "Mensaje, medios y monitoreo.", items: [
    { title: "Mensaje", Icon: IconMensaje, text: "Qué decir y cómo decirlo, construido sobre lo que responde la gente." },
    { title: "Preparación para medios", Icon: IconMedios, text: "Entrevistas, debates y conferencias con la vocería preparada." },
    { title: "Monitoreo", Icon: IconMonitoreo, text: "Seguimiento de notas, entrevistas y conversación pública." },
  ] },
]

/** Adds .is-in once the element is on screen (icons draw in). No observer, no wait. */
function useInView<T extends Element>() {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") { setInView(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect() } }, { threshold: 0.2 })
    io.observe(el); return () => io.disconnect()
  }, [])
  return [ref, inView] as const
}

function PracticeRow({ group, index }: { group: PracticeGroup; index: number }) {
  const [ref, inView] = useInView<HTMLElement>()
  const span = group.items.length === 2 ? "lg:col-span-3" : "lg:col-span-2"
  return (
    <section ref={ref} id={group.id} aria-labelledby={`${group.id}-h`}
      className={cn("grid scroll-mt-24 gap-6 border-b border-line py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-10 lg:py-12", inView && "is-in")}>
      <header className="grid content-start gap-2">
        <span className="font-mono text-xs tabular-nums text-navy">0{index + 1}</span>
        <h2 id={`${group.id}-h`} className="m-0 text-2xl font-semibold leading-tight tracking-[-.01em] text-ink">{group.name}</h2>
        <p className="m-0 max-w-[28ch] text-[15px] text-ink-soft">{group.lead}</p>
      </header>
      <ul className="m-0 grid list-none gap-x-8 gap-y-7 p-0 sm:grid-cols-2 lg:grid-cols-6">
        {group.items.map(({ title, text, Icon }, i) => (
          <li key={title} className={cn("group grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-1.5 lg:grid-cols-1 lg:justify-items-center lg:text-center", span)}>
            <Icon className="icon-draw row-span-2 size-11 text-navy transition-transform duration-300 ease-out group-hover:-translate-y-1 lg:row-span-1 lg:mb-2 lg:size-14"
              style={{ "--d": `${i * 110}ms` } as CSSProperties} />
            <h3 className="m-0 text-[15px] font-semibold uppercase tracking-[.08em] text-ink">{title}</h3>
            <p className="m-0 max-w-[30ch] text-[15px] leading-relaxed text-ink-soft">{text}</p>
          </li>))}
      </ul>
    </section>
  )
}

export function PracticasPage() {
  return (
    <>
      <Hero eyebrow="Lo que hacemos" title="Prácticas" />
      <section aria-labelledby="practicas-intro" className="bg-ground pb-16 pt-16 md:pb-24 md:pt-24">
        <Container className="grid gap-10 md:gap-12">
          <div className="grid max-w-[46rem] justify-items-center gap-4 justify-self-center text-center">
            <span className="font-mono text-xs uppercase tracking-[.18em] text-navy">Política · Opinión pública · Comunicación</span>
            <p id="practicas-intro" className="m-0 text-balance text-2xl font-normal leading-snug text-ink md:text-[2rem]">
              Medimos lo que piensa la gente, lo traducimos en estrategia y lo comunicamos, <span className="text-ink-soft">para gobiernos, candidaturas, partidos e instituciones.</span>
            </p>
          </div>

          <div className="border-t border-line">
            {PRACTICE_GROUPS.map((g, i) => <PracticeRow key={g.id} group={g} index={i} />)}
          </div>

          <div className="grid justify-items-center gap-4 text-center">
            <Link to="/contacto" className="inline-flex items-center gap-2 rounded-xs bg-night px-7 py-3.5 text-[15px] font-semibold text-cream no-underline transition-colors hover:bg-navy">
              Hablemos de su proyecto <ArrowRight size={16} className="text-gold" />
            </Link>
            <Link to="/encuestas" className="text-[15px] text-navy underline decoration-line-strong underline-offset-4 hover:decoration-navy">o consulte las encuestas publicadas</Link>
            <p className="m-0 font-mono text-xs text-ink-soft">Descripciones provisionales: texto final pendiente del cliente.</p>
          </div>
        </Container>
      </section>
      <CombinedFeaturedSection />
      <section className="bg-navy text-white">
        <Container className="flex flex-wrap items-center justify-between gap-5 py-10">
          <p className="m-0 text-2xl font-semibold">¿Tiene un proyecto?</p>
          <Link to="/contacto" className="rounded-xs bg-gold px-6 py-3 text-[15px] font-semibold text-night no-underline">Contactar</Link>
        </Container>
      </section>
    </>
  )
}

export function NosotrosPage() {
  return (
    <>
      <Hero eyebrow="Quiénes somos" title="Nosotros" />
      <Container className="grid gap-6 py-14">
        <p className="m-0 max-w-[62ch] text-lg">Olivares Plata Consultores es una consultora de política, opinión pública y comunicación con sede en Toluca, Estado de México.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="grid gap-3 rounded-2xl border border-dashed border-line-strong p-5 text-ink-soft">
              <div className="aspect-square rounded-xl bg-line" />
              <span className="text-sm">Integrante del equipo: foto, nombre y cargo pendientes</span>
            </div>))}
        </div>
      </Container>
    </>
  )
}

export function ContactoPage() {
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget); const n: Record<string, string> = {}
    if (!String(f.get("nombre")).trim()) n.nombre = "Escriba su nombre."
    if (!/^\S+@\S+\.\S+$/.test(String(f.get("correo")))) n.correo = "Escriba un correo válido."
    if (String(f.get("mensaje")).trim().length < 10) n.mensaje = "Cuéntenos un poco más (mínimo 10 caracteres)."
    if (!f.get("privacidad")) n.privacidad = "Debe aceptar el aviso de privacidad."
    setErr(n); if (!Object.keys(n).length) setSent(true)
  }
  const field = "rounded-xl border border-line-strong bg-surface px-3.5 py-3 text-[15px] text-ink outline-none focus:border-navy"
  return (
    <>
      <Hero eyebrow="Hablemos" title="Contactar" />
      <Container className="grid gap-10 py-14 md:grid-cols-[1fr_1.2fr]">
        <div className="grid content-start gap-4">
          <h2 className="m-0 text-xl font-semibold tracking-[.02em]">OLIVARES PLATA Y CONSULTORES</h2>
          <p className="m-0 flex gap-2 text-ink-soft"><MapPin size={18} className="mt-0.5 flex-none text-navy" /><span className="select-all">{ADDRESS}</span></p>
          <a href="https://www.google.com/maps/search/?api=1&query=San+Juan+201+Plazas+de+San+Buenaventura+Toluca" target="_blank" rel="noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-navy">Ver en Google Maps <ExternalLink size={14} /></a>
          <p className="m-0 text-sm text-ink-soft">Teléfono y correo: pendientes del cliente.</p>
        </div>
        <form onSubmit={submit} noValidate className="grid gap-4 rounded-2xl border border-line bg-surface p-6">
          {sent ? (
            <p className="m-0 py-10 text-center text-lg">Gracias. Esta es una vista previa: el envío real se conectará cuando el cliente confirme el correo de destino.</p>
          ) : (<>
            {[["nombre", "Nombre", "text"], ["correo", "Correo electrónico", "email"], ["organizacion", "Organización (opcional)", "text"]].map(([id, l, t]) => (
              <label key={id} htmlFor={id} className="grid gap-1.5 text-sm font-medium">{l}
                <input id={id} name={id} type={t} className={cn(field, err[id] && "border-[#B3261E]")} aria-invalid={!!err[id]} />
                {err[id] && <span className="text-[13px] font-normal text-[#B3261E]">{err[id]}</span>}</label>))}
            <label htmlFor="mensaje" className="grid gap-1.5 text-sm font-medium">Mensaje
              <textarea id="mensaje" name="mensaje" rows={5} className={cn(field, err.mensaje && "border-[#B3261E]")} aria-invalid={!!err.mensaje} />
              {err.mensaje && <span className="text-[13px] font-normal text-[#B3261E]">{err.mensaje}</span>}</label>
            <label htmlFor="privacidad" className="flex items-start gap-2 text-sm"><input id="privacidad" name="privacidad" type="checkbox" className="mt-1" />
              <span>Acepto el aviso de privacidad.{err.privacidad && <span className="block text-[13px] text-[#B3261E]">{err.privacidad}</span>}</span></label>
            <button type="submit" className="w-fit cursor-pointer rounded-xl border-0 bg-navy px-6 py-3 text-[15px] font-semibold text-white">Enviar mensaje</button>
          </>)}
        </form>
      </Container>
    </>
  )
}

export function MediosPage({ kind }: { kind: "articulos" | "entrevistas" }) {
  const Icon = kind === "articulos" ? Newspaper : PlayCircle
  const items = allPress(kind === "articulos" ? "articulo" : "entrevista")
  return (
    <>
      <Hero eyebrow="Media" title={kind === "articulos" ? "Artículos" : "Entrevistas"} />
      <Container className="grid gap-8 py-12">
        <div role="tablist" className="flex gap-2">
          {[["articulos", "Artículos"], ["entrevistas", "Entrevistas"]].map(([k, l]) => (
            <NavLink key={k} to={`/medios/${k}`} role="tab" aria-selected={kind === k}
              className={cn("rounded-xs border px-4 py-2 text-sm font-medium no-underline",
                kind === k ? "border-ink bg-ink text-ground" : "border-line-strong text-ink")}>{l}</NavLink>))}
        </div>
        {items.length > 0 ? (
          <div className="grid gap-8 md:grid-cols-2">{items.map(p => <PressCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="grid justify-items-start gap-4 rounded-2xl border border-dashed border-line-strong p-8 text-ink-soft md:grid-cols-[auto_1fr] md:items-center md:gap-6">
            <span className="grid size-14 place-items-center rounded-xl bg-line text-navy"><Icon size={26} /></span>
            <div className="grid gap-1.5">
              <p className="m-0 text-lg font-semibold text-ink">{kind === "articulos" ? "Aún no hay artículos publicados." : "Aún no hay entrevistas publicadas."}</p>
              <p className="m-0 max-w-[60ch] text-[15px]">{kind === "articulos" ? "Aquí aparecerán las notas y columnas que citan los estudios de Olivares Plata, con enlace al medio original." : "Aquí aparecerán las entrevistas en radio, televisión y video, con enlace a la grabación original."}</p>
              <Link to="/admin#medios" className="mt-1 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-navy"><Plus size={15} />Agregar una nota desde Administración</Link>
            </div>
          </div>
        )}
      </Container>
    </>
  )
}
