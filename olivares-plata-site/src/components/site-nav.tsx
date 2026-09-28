import { useEffect, useState } from "react"
import type React from "react"
import { Link, NavLink, useLocation } from "react-router-dom"
import { ArrowRight, Lock, Menu, Newspaper, PlayCircle, X } from "lucide-react"
import { IconEncuestas, IconEstrategia, IconMensaje } from "@/components/practice-icons"
import { cn } from "@/lib/utils"
import { LogoMark } from "@/components/logo"
import { ADMIN_HREF } from "@/lib/admin-href"
import { useProximityGlow } from "@/hooks/use-proximity-glow"
import { POLLS } from "@/content/polls"
import {
  NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList,
  NavigationMenuPopup, NavigationMenuPositioner, NavigationMenuTrigger, navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu-1"

/** The nav turns solid at this scroll position, like atlasintel.org. */
const SOLID_AT = 80

const TOPICS = [
  { t: "Electoral", d: "Intención de voto y careos por estado" },
  { t: "Aprobación", d: "Evaluación de gobiernos y autoridades" },
  { t: "Agenda pública", d: "Los temas que preocupan a la ciudadanía" },
]
const PRACTICES = [
  { icon: IconEncuestas, to: "/practicas#encuestas", t: "Encuestas", d: "Estudios de opinión estatales y nacionales" },
  { icon: IconEstrategia, to: "/practicas#estrategia", t: "Estrategia política", d: "Lectura del contexto y rutas de decisión" },
  { icon: IconMensaje, to: "/practicas#comunicacion", t: "Comunicación", d: "Mensaje, medios y monitoreo" },
]
const MEDIA = [
  { icon: Newspaper, to: "/medios/articulos", t: "Artículos", d: "Notas y columnas que citan nuestros estudios" },
  { icon: PlayCircle, to: "/medios/entrevistas", t: "Entrevistas", d: "Participaciones en televisión y radio" },
]

// Triggers sit on the dark bar: override the component's light-background defaults.
const onDark = "nav-link h-10 bg-transparent px-2.5 lg:px-3.5 text-[15px] font-normal text-cream/85 hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white data-[popup-open]:bg-white/10 data-[popup-open]:text-white data-[popup-open]:hover:bg-white/10 data-[popup-open]:focus:bg-white/10 data-[popup-open]:hover:text-white data-[popup-open]:focus:text-white"
const activeBar = "is-active text-white"

function MenuItem({ to, title, children, icon: Icon, iconClassName }: { to: string; title: string; children: React.ReactNode; icon?: React.ComponentType<{ className?: string }>; iconClassName?: string }) {
  return (
    <li>
      <NavigationMenuLink render={<Link to={to} />} className="flex-row items-start gap-3 p-3 text-ink no-underline">
        {Icon && <Icon className={cn("mt-0.5 size-4 flex-none text-navy", iconClassName)} />}
        <span className="grid gap-1">
          <span className="text-sm font-semibold leading-none">{title}</span>
          <span className="text-[13px] leading-snug text-muted-foreground">{children}</span>
        </span>
      </NavigationMenuLink>
    </li>
  )
}

export function SiteNav() {
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  const { pathname, key } = useLocation()
  // Desktop menu is controlled so any navigation (including /practicas#… on the same page) closes it.
  const [menu, setMenu] = useState<unknown>(null)
  const [navKey, setNavKey] = useState(key)
  if (navKey !== key) { setNavKey(key); setMenu(null); setOpen(false) }
  const latest = POLLS.filter(p => !p.sample).slice(0, 4)   // announced polls have no page to open yet
  const logoRef = useProximityGlow<HTMLAnchorElement>(180)

  useEffect(() => {
    setOpen(false)
    const onScroll = () => setSolid(window.scrollY > SOLID_AT)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [pathname])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc)
  }, [])

  const is = (p: string) => pathname === p || pathname.startsWith(p + "/")

  return (
    <nav aria-label="Principal"
      className={cn("nav-enter fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 border-b px-5 text-cream transition-[background-color,border-color,padding] duration-150 ease-out md:px-8",
        solid || open ? "border-white/10 bg-night pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-2.5"
                      : "border-transparent bg-transparent pt-[calc(env(safe-area-inset-top,0px)+18px)] pb-4")}>
      <Link ref={logoRef} to="/" className="logo-glow flex items-center gap-3 no-underline" aria-label="Olivares Plata, inicio">
        <span className={cn("block origin-left transition-transform duration-300 ease-out", solid ? "scale-[.78]" : "scale-100")}><LogoMark size={44} /></span>
        <span className={cn("grid leading-tight transition-transform duration-300 ease-out", solid ? "-translate-x-2" : "")}>
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-[.05em]">OLIVARES PLATA</span>
          <span className={cn("hidden overflow-hidden transition-[max-height,opacity] duration-300 ease-out lg:block", solid ? "max-h-0 opacity-0" : "max-h-5 opacity-100")}>
            <span className="block text-[11px] font-medium text-cream/70">política | opinión pública | comunicación</span>
          </span>
        </span>
      </Link>

      {/* Desktop: navigation menu with rich panels */}
      <NavigationMenu className="hidden md:flex" value={menu as never} onValueChange={v => setMenu(v)}>
        <NavigationMenuList>
          <NavigationMenuItem style={{ "--i": 0 } as React.CSSProperties}>
            <NavigationMenuTrigger className={cn(onDark, is("/encuestas") && activeBar)}>Encuestas</NavigationMenuTrigger>
            <NavigationMenuContent>
              <div className="nav-panel grid w-[min(640px,calc(100vw-40px))] grid-cols-[.9fr_1.1fr] gap-2">
                <NavigationMenuLink render={<Link to="/encuestas" />}
                  className="justify-end gap-2 bg-night p-5 text-cream no-underline hover:bg-navy hover:text-white focus:bg-navy focus:text-white">
                  <span className="text-xs uppercase tracking-[.14em] text-sky">Archivo</span>
                  <span className="text-xl font-semibold leading-tight">Todas las encuestas</span>
                  <span className="text-[13px] text-cream/75">Resultados, ficha técnica e informe de cada estudio.</span>
                  <ArrowRight className="mt-2 size-4 !text-gold" />
                </NavigationMenuLink>
                <div className="grid content-start gap-3">
                  <ul className="m-0 grid list-none gap-0 p-0">
                    <li className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">Recientes</li>
                    {latest.map(p => (
                      <li key={p.slug}>
                        <NavigationMenuLink render={<Link to={`/encuestas/${p.slug}`} />} className="flex-row justify-between gap-3 px-3 py-2 text-ink no-underline">
                          <span className="font-medium">{p.state}</span>
                          <span className="text-[13px] text-muted-foreground">{p.title.split(" | ")[1]}</span>
                        </NavigationMenuLink>
                      </li>))}
                  </ul>
                  <ul className="m-0 grid list-none gap-0 border-t border-border p-0 pt-2">
                    <li className="px-3 pb-1 text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">Por tema</li>
                    {TOPICS.map(x => <MenuItem key={x.t} to={`/encuestas?tema=${encodeURIComponent(x.t)}`} title={x.t}>{x.d}</MenuItem>)}
                  </ul>
                </div>
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>

          <NavigationMenuItem style={{ "--i": 1 } as React.CSSProperties}>
            <NavigationMenuTrigger className={cn(onDark, is("/practicas") && activeBar)}>Prácticas</NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="nav-panel m-0 grid w-[380px] list-none gap-0 p-0">
                {PRACTICES.map(x => <MenuItem key={x.t} to={x.to} title={x.t} icon={x.icon} iconClassName="-mt-1 size-7">{x.d}</MenuItem>)}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>

          <NavigationMenuItem style={{ "--i": 2 } as React.CSSProperties}>
            <NavigationMenuTrigger className={cn(onDark, is("/medios") && activeBar)}>Media</NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="nav-panel m-0 grid w-[380px] list-none gap-0 p-0">
                {MEDIA.map(x => <MenuItem key={x.t} to={x.to} title={x.t} icon={x.icon}>{x.d}</MenuItem>)}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>

          <NavigationMenuItem style={{ "--i": 3 } as React.CSSProperties}>
            <NavigationMenuLink render={<Link to="/nosotros" />} className={cn(navigationMenuTriggerStyle(), onDark, "no-underline", is("/nosotros") && activeBar)}>
              Nosotros
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem style={{ "--i": 4 } as React.CSSProperties}>
            {/* Staff entry: upload an Excel poll and get the charts (/admin) */}
            <NavigationMenuLink render={<a href={ADMIN_HREF} />} aria-label="Administración: subir encuesta"
              className={cn(navigationMenuTriggerStyle(), onDark, "flex-row items-center gap-1.5 no-underline", is("/admin") && activeBar)}>
              <Lock className="size-3.5 !text-sky" /><span className="lg:hidden">Admin</span><span className="hidden lg:inline">Administración</span>
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem style={{ "--i": 5 } as React.CSSProperties}>
            <NavigationMenuLink render={<Link to="/contacto" />}
              className={cn(navigationMenuTriggerStyle(), "group/cta ml-2 h-10 flex-row items-center gap-1.5 bg-gold px-4 text-[15px] font-semibold text-night no-underline hover:bg-[#FFE066] hover:text-night focus:bg-[#FFE066] focus:text-night")}>
              Contactar <ArrowRight className="size-4 !text-night transition-transform duration-200 group-hover/cta:translate-x-0.5" />
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>

        <NavigationMenuPositioner className="z-[60]">
          <NavigationMenuPopup className="rounded-xs text-ink shadow-[0_18px_40px_-12px_rgba(6,10,38,.45)]" />
        </NavigationMenuPositioner>
      </NavigationMenu>

      {/* Phones and tablets: full-screen sheet */}
      <button type="button" className="rounded-xs border border-white/30 p-2 md:hidden" aria-expanded={open} aria-controls="mobile-nav"
        aria-label={open ? "Cerrar menú" : "Abrir menú"} onClick={() => setOpen(o => !o)}>
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>
      {open && (
        <div id="mobile-nav" className="sheet-enter fixed inset-x-0 bottom-0 top-[64px] overflow-y-auto bg-night px-5 py-6 md:hidden">
          <ul className="m-0 grid list-none gap-6 p-0">
            {[
              { h: "Encuestas", items: [{ to: "/encuestas", l: "Todas las encuestas" }, ...TOPICS.map(x => ({ to: `/encuestas?tema=${encodeURIComponent(x.t)}`, l: x.t }))] },
              { h: "Prácticas", items: PRACTICES.map(x => ({ to: x.to, l: x.t })) },
              { h: "Media", items: MEDIA.map(x => ({ to: x.to, l: x.t })) },
              { h: "Firma", items: [{ to: "/nosotros", l: "Nosotros" }, { to: "/contacto", l: "Contactar" }] },
              { h: "Equipo", items: [{ to: ADMIN_HREF, l: "Administración", page: true }] },
            ].map(g => (
              <li key={g.h} className="sheet-group grid gap-1 border-t border-white/10 pt-4">
                <span className="text-xs font-semibold uppercase tracking-[.14em] text-sky">{g.h}</span>
                {g.items.map((i: { to: string; l: string; page?: boolean }) => i.page
                  ? <a key={i.to} href={i.to} className="py-1.5 text-xl text-cream no-underline">{i.l}</a>
                  : <NavLink key={i.to} to={i.to} className="py-1.5 text-xl text-cream no-underline">{i.l}</NavLink>)}
              </li>))}
          </ul>
        </div>
      )}
    </nav>
  )
}
