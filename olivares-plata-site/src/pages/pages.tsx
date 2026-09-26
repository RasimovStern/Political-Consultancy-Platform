import { useState, type FormEvent } from "react"
import { Link, NavLink } from "react-router-dom"
import { ExternalLink, MapPin, Newspaper, PlayCircle, Plus } from "lucide-react"
import { PressCard } from "@/components/press-card"
import { allPress } from "@/content/press"
import { Hero } from "@/components/hero"
import { ADDRESS, Container } from "@/components/layout"
import { Component as ParallaxFeatures, type FeatureSection } from "@/components/ui/parallax-scroll-feature-section"
import { cn } from "@/lib/utils"

const PRACTICAS: FeatureSection[] = [
  { id: 1, title: "Encuestas", reverse: false,
    description: "Texto pendiente del cliente. Sondeos de intención de voto, aprobación y agenda pública por estado.",
    imageUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80&fm=jpg&fit=crop" },
  { id: 2, title: "Estrategia política", reverse: true,
    description: "Texto pendiente del cliente. Análisis del contexto electoral y diseño de estrategia.",
    imageUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&q=80&fm=jpg&fit=crop" },
  { id: 3, title: "Comunicación", reverse: false,
    description: "Texto pendiente del cliente. Mensaje, preparación para medios y monitoreo.",
    imageUrl: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&q=80&fm=jpg&fit=crop" },
]

export function PracticasPage() {
  return (
    <>
      <Hero eyebrow="Lo que hacemos" title="Prácticas" />
      <section className="bg-night text-cream"><ParallaxFeatures sections={PRACTICAS} showIntro={false} showOutro={false} /></section>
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
          <div className="grid gap-5 md:grid-cols-2">
            {[1, 2].map(i => (
              <div key={i} className="grid gap-3 rounded-2xl border border-dashed border-line-strong p-5 text-ink-soft">
                <div className="grid aspect-video place-items-center rounded-xl bg-line"><Icon size={28} /></div>
                <span className="text-sm">{kind === "articulos" ? "Aún no hay artículos publicados." : "Aún no hay entrevistas publicadas."}</span>
              </div>))}
            <Link to="/admin#medios" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-navy md:col-span-2"><Plus size={15} />Agregar una nota desde Administración</Link>
          </div>
        )}
      </Container>
    </>
  )
}
