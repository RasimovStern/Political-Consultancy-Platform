import { useState } from "react"
import { CalendarDays, Globe, Newspaper, Play } from "lucide-react"
import { COUNTRY_NAME, type PressItem } from "@/content/press"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Small, simplified flags (no emoji: Windows doesn't render flag emoji). */
function Flag({ cc }: { cc?: string }) {
  const box = "h-3.5 w-5 flex-none overflow-hidden rounded-[1px] ring-1 ring-white/30"
  const v = (a: string, b: string, c: string) => <svg viewBox="0 0 3 2" className={box} aria-hidden><rect width="1" height="2" fill={a} /><rect x="1" width="1" height="2" fill={b} /><rect x="2" width="1" height="2" fill={c} /></svg>
  const h = (a: string, b: string, c: string, mid = 1 / 3) => { const t = (1 - mid) / 2; return <svg viewBox="0 0 1 1" preserveAspectRatio="none" className={box} aria-hidden><rect width="1" height="1" fill={b} /><rect width="1" height={t} fill={a} /><rect y={1 - t} width="1" height={t} fill={c} /></svg> }
  switch (cc) {
    case "MX": return <svg viewBox="0 0 3 2" className={box} aria-hidden><rect width="1" height="2" fill="#006847" /><rect x="1" width="1" height="2" fill="#fff" /><rect x="2" width="1" height="2" fill="#CE1126" /><circle cx="1.5" cy="1" r=".22" fill="#8C5A2B" /></svg>
    case "BR": return <svg viewBox="0 0 20 14" className={box} aria-hidden><rect width="20" height="14" fill="#009C3B" /><path d="M10 1.8 18 7 10 12.2 2 7z" fill="#FFDF00" /><circle cx="10" cy="7" r="3" fill="#002776" /></svg>
    case "US": return <svg viewBox="0 0 20 14" className={box} aria-hidden><rect width="20" height="14" fill="#fff" />{[0, 2, 4, 6, 8, 10, 12].map(y => <rect key={y} y={y} width="20" height="1" fill="#B22234" />)}<rect width="9" height="7" fill="#3C3B6E" /></svg>
    case "ES": return h("#AA151B", "#F1BF00", "#AA151B", 0.5)
    case "AR": return h("#74ACDF", "#fff", "#74ACDF")
    case "CO": return <svg viewBox="0 0 4 4" preserveAspectRatio="none" className={box} aria-hidden><rect width="4" height="2" fill="#FCD116" /><rect y="2" width="4" height="1" fill="#003893" /><rect y="3" width="4" height="1" fill="#CE1126" /></svg>
    case "FR": return v("#0055A4", "#fff", "#EF4135")
    case "IT": return v("#009246", "#fff", "#CE2B37")
    case "PE": return v("#D91023", "#fff", "#D91023")
    case "DE": return h("#000", "#DD0000", "#FFCE00")
    default: return <Globe size={14} className="flex-none text-white/80" aria-hidden />
  }
}

const chip = "inline-flex max-w-full items-center gap-1.5 rounded-xs bg-night/85 px-2 py-1 text-[13px] font-medium text-white backdrop-blur-sm"

export function PressCard({ p, className, as = "a" }: { p: PressItem; className?: string; as?: "a" | "div" }) {
  const [imgOk, setImgOk] = useState(true)
  const [iconOk, setIconOk] = useState(true)
  const Root = as
  return (
    <Root {...(as === "a" ? { href: p.url, target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn("group flex flex-col overflow-hidden rounded-xs border border-line bg-surface text-ink no-underline shadow-[0_10px_30px_-18px_rgba(14,20,51,.35)] transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-ink", className)}>
      <div className="relative aspect-[1.91/1] overflow-hidden bg-night">
        {p.image && imgOk ? (
          <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImgOk(false)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_30%_20%,#2E3A9C,#060A26_70%)] text-cream/70">
            <span className="grid justify-items-center gap-2 px-6 text-center"><Newspaper size={28} /><span className="text-lg font-semibold">{p.outlet}</span></span>
          </div>
        )}
        {p.kind === "entrevista" && (
          <span className="absolute inset-0 grid place-items-center"><span className="grid size-14 place-items-center rounded-full bg-night/70 text-white backdrop-blur-sm"><Play size={24} className="translate-x-0.5" fill="currentColor" /></span></span>
        )}
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap gap-2">
          {p.outlet && (
            <span className={chip}>
              {p.favicon && iconOk && <img src={p.favicon} alt="" referrerPolicy="no-referrer" onError={() => setIconOk(false)} className="size-4 flex-none rounded-[2px] bg-white object-contain" />}
              <span className="truncate">{p.outlet}</span>
            </span>
          )}
          {p.country && <span className={chip}><Flag cc={p.country} />{COUNTRY_NAME[p.country] ?? p.country}</span>}
          {p.draft && <span className={cn(chip, "bg-gold text-night")}>Borrador</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 md:p-6">
        <h3 className="m-0 line-clamp-3 text-xl font-semibold leading-snug">{p.title}</h3>
        {p.description && <p className="m-0 line-clamp-4 text-[15px] leading-relaxed text-ink-soft">{p.description}</p>}
        <div className="mt-auto flex items-center gap-2 border-t border-line pt-3 text-sm text-ink-soft">
          <CalendarDays size={15} aria-hidden />
          {p.published ? <time dateTime={p.published}>{date(p.published, { day: "numeric", month: "short", year: "numeric" })}</time> : <span>Sin fecha</span>}
          {p.author && <span className="ml-auto truncate">{p.author}</span>}
        </div>
      </div>
    </Root>
  )
}
