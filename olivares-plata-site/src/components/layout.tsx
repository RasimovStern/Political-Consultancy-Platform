import { useEffect } from "react"
import { Link, Outlet, useLocation } from "react-router-dom"
import { SiteNav } from "@/components/site-nav"
import { LogoMark } from "@/components/logo"
import { Intro } from "@/components/intro"

export const ADDRESS = "San Juan 201, Plazas de San Buenaventura, 50110 Toluca de Lerdo, Méx."

export function Layout() {
  const { pathname, hash, key } = useLocation()
  // New page → top; a #section link (e.g. /practicas#estrategia) → that section, also when already on the page.
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return }
    const id = decodeURIComponent(hash.slice(1))
    const go = () => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })
    const t = window.setTimeout(go, 60); return () => window.clearTimeout(t)
  }, [pathname, hash, key])
  return (
    <div className="min-h-screen overflow-x-clip">
      <Intro />
      <SiteNav />
      <Outlet />
      <footer className="bg-night text-cream/70">
        <div className="mx-auto grid max-w-[1180px] gap-8 px-5 py-12 md:grid-cols-[1.3fr_1fr_1fr]">
          <div className="grid content-start gap-3">
            <div className="flex items-center gap-3 text-cream"><LogoMark size={36} /><span className="font-semibold tracking-[.05em]">OLIVARES PLATA</span></div>
            <p className="m-0 max-w-[36ch] text-sm">{ADDRESS}</p>
          </div>
          <ul className="m-0 grid list-none content-start gap-2 p-0 text-sm">
            {[["/encuestas", "Encuestas"], ["/practicas", "Prácticas"], ["/nosotros", "Nosotros"]].map(([to, l]) =>
              <li key={to}><Link to={to} className="text-cream/80 no-underline hover:text-white">{l}</Link></li>)}
          </ul>
          <ul className="m-0 grid list-none content-start gap-2 p-0 text-sm">
            {[["/medios/articulos", "Artículos"], ["/medios/entrevistas", "Entrevistas"], ["/contacto", "Contacto"]].map(([to, l]) =>
              <li key={to}><Link to={to} className="text-cream/80 no-underline hover:text-white">{l}</Link></li>)}
          </ul>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-[1180px] flex-wrap justify-between gap-2 px-5 py-5 text-xs">
            <span>© 2026 Olivares Plata Consultores, S.A. de C.V.</span>
            <span className="flex gap-4"><span>Aviso de privacidad: texto pendiente</span><Link to="/admin" className="text-cream/70 no-underline hover:text-white">Administración</Link></span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[1180px] px-5 ${className}`}>{children}</div>
}
