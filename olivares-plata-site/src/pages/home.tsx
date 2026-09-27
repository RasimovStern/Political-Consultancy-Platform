import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { ParallaxComponent } from "@/components/ui/parallax-scrolling"
import { Container } from "@/components/layout"
import { PollCard } from "@/pages/polls"
import { POLLS } from "@/content/polls"
import { allPress } from "@/content/press"
import { PressCard } from "@/components/press-card"
import { IconEncuestas, IconEstrategia, IconMensaje } from "@/components/practice-icons"
import layer1 from "@/assets/parallax/layer-1-datos.webp"
import layer2 from "@/assets/parallax/layer-2-mexico.webp"
import layer4 from "@/assets/parallax/layer-4-barras.webp"

const HOME_PRACTICES = [
  { to: "/practicas#encuestas", name: "Encuestas", Icon: IconEncuestas, lead: "Estudios de opinión estatales y nacionales: intención de voto, aprobación y agenda pública." },
  { to: "/practicas#estrategia", name: "Estrategia política", Icon: IconEstrategia, lead: "Lectura del contexto y rutas de decisión para campañas e instituciones." },
  { to: "/practicas#comunicacion", name: "Comunicación", Icon: IconMensaje, lead: "Mensaje, preparación para medios y monitoreo de la conversación pública." },
]

/** Provisional Inicio: stands in until the client's home-page templates arrive. */
export function HomePage() {
  const press = allPress().slice(0, 2)
  const latest = POLLS.filter(p => !p.sample).concat(POLLS.filter(p => p.sample)).slice(0, 2)
  return (
    <>
      <ParallaxComponent
        headerId="hero"
        className="home-parallax [--parallax-bg:var(--color-night)]"
        layer1Src={layer1} layer2Src={layer2} layer4Src={layer4}
        speeds={[55, 42, 30, 8]}
        title={
          <div className="grid justify-items-center gap-5 px-5 text-center text-cream">
            <span className="font-mono text-xs uppercase tracking-[.2em] text-sky">política | opinión pública | comunicación</span>
            <h1 className="parallax__title !text-[clamp(3rem,11vw,9.5rem)] !m-0">Olivares Plata</h1>
            <p className="m-0 max-w-[46ch] text-lg text-cream/85">Encuestas estatales, estrategia y comunicación política desde Toluca para todo México.</p>
            <div className="mt-1 flex flex-wrap justify-center gap-3">
              <Link to="/encuestas" className="rounded-xs bg-gold px-6 py-3.5 text-[15px] font-semibold text-night no-underline">Ver encuestas</Link>
              <Link to="/contacto" className="rounded-xs border border-white/35 bg-night/30 px-6 py-3.5 text-[15px] font-medium text-cream no-underline backdrop-blur-sm">Contactar</Link>
            </div>
          </div>
        }
      >
        <Container className="grid w-full gap-8 text-cream">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid gap-2">
              <span className="font-mono text-xs uppercase tracking-[.16em] text-sky">Encuestas recientes</span>
              <h2 className="m-0 text-3xl font-semibold tracking-tight md:text-4xl">Lo que opina cada estado</h2>
            </div>
            <Link to="/encuestas" className="inline-flex items-center gap-1.5 text-[15px] font-medium text-gold no-underline">Todas las encuestas <ArrowRight size={16} /></Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2">{latest.map(p => <PollCard key={p.slug} p={p} />)}</div>
        </Container>
      </ParallaxComponent>
      <section aria-labelledby="home-practicas" className="bg-ground py-16 md:py-20">
        <Container className="grid gap-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid gap-2">
              <span className="font-mono text-xs uppercase tracking-[.16em] text-navy">Prácticas</span>
              <h2 id="home-practicas" className="m-0 text-3xl font-semibold tracking-tight md:text-4xl">Encuestas, estrategia y comunicación</h2>
            </div>
            <Link to="/practicas" className="inline-flex items-center gap-1.5 text-[15px] font-medium text-navy no-underline">Ver prácticas <ArrowRight size={16} /></Link>
          </div>
          <ul className="m-0 grid list-none border-t border-line p-0 md:grid-cols-3">
            {HOME_PRACTICES.map(({ to, name, lead, Icon }) => (
              <li key={to} className="border-b border-line md:border-b-0 md:border-r md:last:border-r-0">
                <Link to={to} className="group grid h-full content-start gap-3 py-8 text-ink no-underline md:px-8 md:first:pl-0">
                  <Icon className="size-12 text-navy transition-transform duration-300 ease-out group-hover:-translate-y-1" />
                  <h3 className="m-0 text-xl font-semibold">{name}</h3>
                  <p className="m-0 max-w-[32ch] text-[15px] leading-relaxed text-ink-soft">{lead}</p>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-navy">Conocer más <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" /></span>
                </Link>
              </li>))}
          </ul>
        </Container>
      </section>
      {press.length > 0 && (
        <section className="bg-ground py-16">
          <Container className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="grid gap-2">
                <span className="font-mono text-xs uppercase tracking-[.16em] text-navy">En los medios</span>
                <h2 className="m-0 text-3xl font-semibold tracking-tight md:text-4xl">Lo que se dice de nuestros estudios</h2>
              </div>
              <Link to="/medios/articulos" className="inline-flex items-center gap-1.5 text-[15px] font-medium text-navy no-underline">Ver todo <ArrowRight size={16} /></Link>
            </div>
            <div className="grid gap-8 md:grid-cols-2">{press.map(p => <PressCard key={p.id} p={p} />)}</div>
          </Container>
        </section>
      )}
      <section className="bg-navy text-white">
        <Container className="flex flex-wrap items-center justify-between gap-5 py-10">
          <p className="m-0 text-2xl font-semibold">¿Tiene un proyecto?</p>
          <Link to="/contacto" className="rounded-xs bg-gold px-6 py-3 text-[15px] font-semibold text-night no-underline">Contactar</Link>
        </Container>
      </section>
      <p className="m-0 bg-ground py-3 text-center font-mono text-xs text-ink-soft">Página de inicio provisional: se reemplazará con las plantillas del cliente.</p>
    </>
  )
}
