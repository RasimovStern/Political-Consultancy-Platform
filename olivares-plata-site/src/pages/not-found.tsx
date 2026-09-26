import { Link } from "react-router-dom"
import { Hero } from "@/components/hero"

export function NotFound() {
  return (
    <Hero eyebrow="Error 404" title="Página no encontrada">
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link to="/encuestas" className="rounded-xs bg-gold px-5 py-3 text-[15px] font-semibold text-night no-underline">Ver encuestas</Link>
        <Link to="/contacto" className="rounded-xs border border-white/35 px-5 py-3 text-[15px] text-cream no-underline">Contactar</Link>
      </div>
    </Hero>
  )
}
