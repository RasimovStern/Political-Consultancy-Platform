import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { ParallaxComponent } from "@/components/ui/parallax-scrolling"
import { Container } from "@/components/layout"
import { PollCard } from "@/pages/polls"
import { POLLS } from "@/content/polls"
import { allPress } from "@/content/press"
import { PressCard } from "@/components/press-card"
import layer1 from "@/assets/parallax/layer-1-datos.webp"
import layer2 from "@/assets/parallax/layer-2-mexico.webp"
import layer4 from "@/assets/parallax/layer-4-barras.webp"

/** Provisional Inicio: stands in until the client's home-page templates arrive. */
export function HomePage() {
  const press = allPress().slice(0, 2)
  const latest = POLLS.filter(p => !p.sample).concat(POLLS.filter(p => p.sample)).slice(0, 2)
  return (
    <>
      <ParallaxComponent
        headerId="hero"
        className="[--parallax-bg:var(--color-night)]"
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
          <p className="m-0 font-mono text-xs text-cream/50">Página de inicio provisional: se reemplazará con las plantillas del cliente.</p>
        </Container>
      </ParallaxComponent>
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
    </>
  )
}
