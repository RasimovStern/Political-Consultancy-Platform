import { useState } from "react"
import { CalendarDays, Newspaper, Play } from "lucide-react"
import type { PressItem } from "@/content/press"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"

const chip = "inline-flex max-w-full items-center gap-1.5 rounded-xs bg-night/85 px-2 py-1 text-[13px] font-medium text-white backdrop-blur-sm"

export function PressCard({ p, className, as = "a" }: { p: PressItem; className?: string; as?: "a" | "div" }) {
  const [imgOk, setImgOk] = useState(true)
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
              <span className="truncate">{p.outlet}</span>
            </span>
          )}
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
