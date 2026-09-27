import * as React from "react"
import { Link } from "react-router-dom"
import { Activity, ArrowRight, GalleryVerticalEnd, MapPin, Newspaper, Pause, Play, Table2 } from "lucide-react"
import DottedMap from "dotted-map/without-countries"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, LabelList } from "recharts"
import * as RechartsPrimitive from "recharts"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { LogoMark } from "@/components/logo"
import { SONORA_2026_07 } from "@/content/sonora-2026-07"
import type { Block } from "@/content/types"
import mexicoDots from "@/content/generated/mexico-dots.json"

/*
 * Prácticas · "En la práctica": four cells in a 2×2 grid (map · featured study · chart · two links).
 * Structure and motion follow the combined-featured-section template; every figure comes from
 * the published Sonora poll (src/content/sonora-2026-07.ts), nothing is invented here.
 */

const block = <K extends Block["kind"]>(id: string, kind: K) =>
  SONORA_2026_07.sections.flatMap(s => s.blocks).find(b => b.id === id && b.kind === kind) as Extract<Block, { kind: K }> | undefined
const val = (rows: { label: string; value: number }[] | undefined, label: string) => rows?.find(r => r.label === label)?.value

export default function CombinedFeaturedSection() {
  const featuredCasestudy = {
    tags: "Caso publicado · La Crónica de Hoy",
    title: "Sonora, julio de 2026.",
    subtitle: "Una encuesta estatal rumbo a 2027: preferencia por partido, careos, rechazo y evaluación del gobierno.",
    to: `/encuestas/${SONORA_2026_07.slug}`,
  }

  return (
    <section className="bg-surface py-20 md:py-24">
      <div className="mx-auto mb-10 grid max-w-[1180px] gap-3 px-5">
        <span className="font-mono text-xs uppercase tracking-[.18em] text-navy">En la práctica</span>
        <h2 className="m-0 max-w-[24ch] text-balance text-3xl font-semibold leading-tight tracking-[-.01em] md:text-4xl">Así se ve un estudio publicado.</h2>
      </div>
      <div className="mx-auto grid max-w-[1180px] grid-cols-1 px-5 md:grid-cols-2 md:grid-rows-[auto_auto]">

        {/* 1. MAP - Top Left */}
        <div className="relative overflow-hidden border border-line bg-muted p-6">
          <div className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-[.12em] text-ink-soft">
            <MapPin className="size-4 text-navy" />
            Cobertura
          </div>
          <h3 className="m-0 text-xl font-normal leading-snug text-ink">
            Estudios en {STATES.length} estados.{" "}
            <span className="text-ink-soft">{listEs(STATES.map(s => s.name))}.</span>
          </h3>

          <div className="relative mt-6">
            <div style={{ left: `${(TOLUCA.x / W) * 100}%`, top: `${(TOLUCA.y / H) * 100}%` }} className="absolute z-10 flex -translate-x-1/2 translate-y-6 whitespace-nowrap items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-[0_6px_18px_-8px_rgba(14,20,51,.35)]">
              <MapPin className="size-3.5 text-navy" /> Oficina en Toluca, Estado de México
            </div>
            <MexicoMap />
          </div>
        </div>

        {/* 2. FEATURED CASE STUDY BLOCK - Top Right */}
        <div className="flex flex-col justify-between gap-6 border border-line bg-surface p-6 md:border-l-0">
          <div className="grid gap-2">
            <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.12em] text-ink-soft">
              <GalleryVerticalEnd className="size-4 text-navy" /> {featuredCasestudy.tags}
            </span>
            <h3 className="m-0 text-xl font-normal leading-snug text-ink">
              <Link to={featuredCasestudy.to} className="text-ink no-underline decoration-gold decoration-2 underline-offset-4 hover:underline">{featuredCasestudy.title}</Link>{" "}
              <span className="text-ink-soft">{featuredCasestudy.subtitle}</span>
            </h3>
          </div>
          <div className="flex w-full items-center justify-center">
            <FeaturedMessageCard />
          </div>
        </div>

        {/* 3. CHART - Bottom Left */}
        <div className="space-y-4 border border-line bg-muted p-6 md:border-t-0">
          <div className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-[.12em] text-ink-soft">
            <Activity className="size-4 text-navy" />
            Careos · Sonora
          </div>
          <h3 className="m-0 text-xl font-normal leading-snug text-ink">
            La ventaja depende de la candidatura.{" "}
            <span className="text-ink-soft">Colosio Riojas frente a tres posibles candidaturas de Morena. Cada par es un careo distinto, no una serie en el tiempo.</span>
          </h3>
          <MonitoringChart />
        </div>

        {/* 4. ALL FEATURE CARDS - Bottom Right */}
        <div className="grid sm:grid-cols-2 md:border-t-0">
          <FeatureCard
            to="/encuestas"
            icon={<Table2 className="size-4 text-navy" />}
            title="Encuestas"
            subtitle="Resultados completos."
            description="Cada estudio con su ficha técnica, gráficas y el informe en PDF."
          />
          <FeatureCard
            to="/medios/articulos"
            icon={<Newspaper className="size-4 text-navy" />}
            title="Medios"
            subtitle="En la prensa."
            description="Notas y entrevistas que citan nuestros estudios."
          />
        </div>
      </div>
    </section>
  )
}

// ----------------- Feature Card Component -------------------
function FeatureCard({ to, icon, title, subtitle, description }: { to: string; icon: React.ReactNode; title: string; subtitle: string; description: string }) {
  return (
    <Link to={to} className="group relative flex min-h-56 flex-col gap-3 pb-36 md:pb-6 border border-line bg-background p-6 text-ink no-underline transition-colors hover:bg-surface md:border-l-0 [&+&]:max-sm:border-t-0 sm:[&+&]:border-l-0">
      <div className="flex items-center gap-4">
        <div className="grid gap-4">
          <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.12em] text-ink-soft">
            {icon}
            {title}
          </span>
          <h3 className="m-0 text-lg font-normal leading-snug text-ink">
            {subtitle}{" "}
            <span className="text-ink-soft">{description}</span>
          </h3>
        </div>
      </div>

      {/* Card pinned to bottom right */}
      <Card className="absolute bottom-0 right-0 h-28 w-32 gap-0 overflow-hidden border-8 border-b-0 border-r-0 border-background p-0 py-0 transition-colors group-hover:border-surface md:h-32 md:w-40">
        {/* The mark on a light brand gradient (ground → sky), so the navy ring and gold half-disc keep their contrast. */}
        <div className="grid size-full place-items-center bg-[linear-gradient(135deg,#FFFFFF_0%,#EEF1F6_42%,#8EC5EA_100%)] pb-9 pr-9 md:pb-5 md:pr-5 transition-[background-position] duration-500 [background-size:160%_160%] [background-position:0%_0%] group-hover:[background-position:100%_100%]">
          <span className="block size-12 transition-transform duration-500 ease-out group-hover:scale-110 md:size-16 [&>svg]:size-full"><LogoMark size={64} /></span>
        </div>
      </Card>

      {/* Arrow icon on top of Card */}
      <div className="absolute bottom-2 right-2 z-10 flex items-center gap-2 border border-line bg-background p-3">
        <ArrowRight className="size-4 text-navy transition-transform duration-300 group-hover:-rotate-45 group-focus-visible:-rotate-45" />
      </div>
    </Link>
  )
}

// ----------------- Map -------------------
// Capitals of the states with published or scheduled studies (src/content/polls.ts).
const STATES = [
  { name: "Sonora", lat: 29.07, lng: -110.96 },
  { name: "Sinaloa", lat: 24.8, lng: -107.39 },
  { name: "Durango", lat: 24.02, lng: -104.67 },
  { name: "Michoacán", lat: 19.7, lng: -101.19 },
  { name: "Estado de México", lat: 19.29, lng: -99.66 },
]
const listEs = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`)

const map = new DottedMap({ map: mexicoDots as never })
for (const s of STATES) map.addPin({ lat: s.lat, lng: s.lng, svgOptions: { color: "#F2CF3A", radius: 0.9 } })
const points = map.getPoints() as { x: number; y: number; svgOptions?: { color?: string; radius?: number } }[]
const W = map.image.width, H = map.image.height
const PIN_NAMES = new Map(points.filter(p => p.svgOptions).map((p, i) => [`${p.x},${p.y}`, STATES[i]?.name ?? ""]))
const TOLUCA = points.filter(p => p.svgOptions).at(-1) ?? { x: W / 2, y: H / 2 }

const MexicoMap = () => (
  <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full text-navy/45" role="img" aria-label={`Mapa de México con ${STATES.length} estados marcados`}>
    {points.map((point, i) =>
      point.svgOptions ? (
        <g key={i} className="map-pin" style={{ "--d": `${i % 7 * 140}ms` } as React.CSSProperties}>
          <title>{PIN_NAMES.get(`${point.x},${point.y}`)}</title>
          <circle cx={point.x} cy={point.y} r={1.9} className="fill-none stroke-navy" strokeWidth={0.28} />
          <circle cx={point.x} cy={point.y} r={point.svgOptions.radius} fill={point.svgOptions.color} />
        </g>
      ) : (
        <circle key={i} cx={point.x} cy={point.y} r={0.24} fill="currentColor" />
      ))}
  </svg>
)

// ----------------- Chart -------------------
const careos = block("careos", "careos")?.panels ?? []
const chartData = careos.map(p => {
  const morena = p.rows.find(r => r.party === "morena")
  return { careo: `${p.title}: ${morena?.label ?? ""}`, short: morena?.label.split(" ").slice(-1)[0] ?? p.title, mc: val(p.rows, "Luis D. Colosio Riojas") ?? 0, morena: morena?.value ?? 0 }
})

// Party colours by convention (same as the Encuestas pages): MC orange, Morena maroon.
const chartConfig = {
  mc: { label: "Luis D. Colosio Riojas (MC)", color: "#E8620E" },
  morena: { label: "Candidatura de Morena", color: "#7A1E2E" },
} satisfies ChartConfig

function MonitoringChart() {
  const reduce = usePrefersReducedMotion()
  const pct = (v: unknown) => `${v}%`
  return (
    <figure className="m-0 grid gap-3">
      <ChartContainer className="aspect-auto h-60" config={chartConfig}>
        <BarChart data={chartData} margin={{ top: 22, right: 4, bottom: 0, left: 4 }} barCategoryGap="22%" barGap={4}>
          <XAxis dataKey="short" tickLine={false} axisLine={{ stroke: "rgba(14,20,51,.24)" }} tick={{ fontSize: 12, fill: "#545C7A" }} interval={0} tickFormatter={(v: string) => `vs. ${v}`} />
          <YAxis hide domain={[0, 36]} />
          <CartesianGrid vertical={false} horizontal={false} />
          <ChartTooltip cursor={{ fill: "rgba(14,20,51,.05)" }} content={<ChartTooltipContent labelKey="careo" unit="%" />} />
          <Bar isAnimationActive={!reduce} animationDuration={900} dataKey="mc" fill="var(--color-mc)" radius={[2, 2, 0, 0]}>
            <LabelList dataKey="mc" position="top" offset={6} fontSize={11} fontWeight={600} fill="#0E1433" formatter={pct} />
          </Bar>
          <Bar isAnimationActive={!reduce} animationDuration={900} animationBegin={150} dataKey="morena" fill="var(--color-morena)" radius={[2, 2, 0, 0]}>
            <LabelList dataKey="morena" position="top" offset={6} fontSize={11} fontWeight={600} fill="#0E1433" formatter={pct} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <figcaption className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-soft">
        {Object.entries(chartConfig).map(([k, c]) => <span key={k} className="flex items-center gap-2"><i className="inline-block size-2.5" style={{ background: c.color }} />{c.label}</span>)}
        <span className="basis-full font-mono text-xs">Fuente: Encuesta Crónica, La Crónica de Hoy, 7 jul. 2026.</span>
      </figcaption>
    </figure>
  )
}

// ----------------- Featured messages -------------------
interface Message {
  title: string
  time: string
  content: string
  color: string
}

const partido = block("partido", "party-bars")?.rows
const rechazo = block("rechazo", "party-hbars")?.rows
const split = (id: string) => block(id, "split")?.rows
const colosio = block("opinion", "balance")?.rows.find(r => r.name.startsWith("Luis Donaldo"))

const messages: Message[] = [
  { title: "Preferencia por partido", time: "Preferencia electoral", color: "bg-navy",
    content: `Morena ${val(partido, "Morena")}%, MC ${val(partido, "MC")}%, PAN ${val(partido, "PAN")}%; ${val(partido, "No sabe")}% aún no decide.` },
  { title: "Rechazo", time: "Preferencia electoral", color: "bg-signal",
    content: `${val(rechazo, "PRI")}% nunca votaría por el PRI; ${val(rechazo, "Morena")}%, por Morena.` },
  { title: "Continuidad", time: "Gobierno y contexto", color: "bg-sky",
    content: `${val(split("continuidad"), "Que gobierne otro partido")}% prefiere que gobierne otro partido; ${val(split("continuidad"), "Que siga Morena")}%, que siga Morena.` },
  { title: "Opinión de personajes", time: "Candidaturas", color: "bg-gold",
    content: colosio ? `Colosio Riojas: ${colosio.pos}% opinión positiva y ${colosio.neg}% negativa.` : "" },
  { title: "Coordinación", time: "Gobierno y contexto", color: "bg-night",
    content: `${val(split("coordinacion"), "Muy / algo coordinados")}% ve muy o algo coordinados a la presidenta y al gobernador.` },
  { title: "Programas sociales", time: "Gobierno y contexto", color: "bg-navy",
    content: `${val(split("programas"), "Sí")}% recibe, o tiene un familiar que recibe, un programa federal.` },
].filter(m => m.content && !m.content.includes("undefined"))

const VISIBLE = 4

function FeaturedMessageCard() {
  const reduce = usePrefersReducedMotion()
  const ref = React.useRef<HTMLDivElement>(null)
  const [tick, setTick] = React.useState(VISIBLE - 1)
  const [inView, setInView] = React.useState(false)
  const [paused, setPaused] = React.useState(false)   // button
  const [holding, setHolding] = React.useState(false) // hover / keyboard focus

  React.useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 })
    io.observe(el); return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    if (reduce || !inView || paused || holding || messages.length <= VISIBLE) return
    const t = window.setInterval(() => setTick(t => t + 1), 2600)
    return () => window.clearInterval(t)
  }, [reduce, inView, paused, holding])

  // Newest on top: the entering card scales up, the rest slide down one row.
  const shown = Array.from({ length: Math.min(VISIBLE, messages.length) }, (_, i) => ({ ...messages[(tick - i) % messages.length], key: tick - i }))

  return (
    <div ref={ref} className="relative grid w-full max-w-md gap-2"
      onMouseEnter={() => setHolding(true)} onMouseLeave={() => setHolding(false)}
      onFocus={() => setHolding(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHolding(false) }}>
      {!reduce && messages.length > VISIBLE && (
        <button type="button" onClick={() => setPaused(p => !p)} aria-pressed={paused}
          className="flex items-center gap-1.5 justify-self-end border border-line bg-surface px-2 py-1 font-mono text-[11px] uppercase tracking-[.08em] text-ink-soft hover:text-ink">
          {paused ? <Play className="size-3" /> : <Pause className="size-3" />}{paused ? "Reanudar" : "Pausar"}
        </button>)}
      <div className="overflow-hidden [mask-image:linear-gradient(to_bottom,#000_70%,transparent)]" aria-live="off">
      <ul className="m-0 grid list-none gap-2.5 p-0">
        {shown.map((msg, i) => (
          <li key={msg.key} className={cn("flex gap-3 border border-line bg-surface p-3 shadow-[0_8px_20px_-14px_rgba(14,20,51,.45)]", i === 0 && !reduce && "animate-scaleUp")}>
            <span aria-hidden className={cn("mt-0.5 size-8 shrink-0", msg.color)} />
            <div className="grid min-w-0 gap-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="m-0 text-sm font-semibold text-ink">{msg.title}</p>
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[.06em] text-ink-soft">{msg.time}</span>
              </div>
              <p className="m-0 text-[13px] leading-snug text-ink-soft">{msg.content}</p>
            </div>
          </li>
        ))}
      </ul>
      </div>
    </div>
  )
}

function usePrefersReducedMotion() {
  const q = "(prefers-reduced-motion: reduce)"
  const [reduce, setReduce] = React.useState(() => typeof window !== "undefined" && !!window.matchMedia?.(q).matches)
  React.useEffect(() => {
    const m = window.matchMedia?.(q); if (!m) return
    const on = () => setReduce(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on)
  }, [])
  return reduce
}

// ----------------- Chart helpers (shadcn chart, trimmed) -------------------
export type ChartConfig = Record<string, { label?: React.ReactNode; icon?: React.ComponentType; color?: string }>

const ChartContext = React.createContext<{ config: ChartConfig } | null>(null)
function useChart() {
  const context = React.useContext(ChartContext)
  if (!context) throw new Error("useChart must be used within a <ChartContainer />")
  return context
}

function ChartContainer({ id, className, children, config, ...props }: React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"]
}) {
  const uniqueId = React.useId()
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`
  return (
    <ChartContext.Provider value={{ config }}>
      <div data-slot="chart" data-chart={chartId}
        className={cn("flex aspect-video justify-center text-xs [&_.recharts-surface]:outline-hidden [&_.recharts-layer]:outline-hidden", className)} {...props}>
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const vars = Object.entries(config).filter(([, c]) => c.color).map(([k, c]) => `  --color-${k}: ${c.color};`).join("\n")
  return vars ? <style dangerouslySetInnerHTML={{ __html: `[data-chart=${id}] {\n${vars}\n}` }} /> : null
}

const ChartTooltip = RechartsPrimitive.Tooltip

type TooltipItem = { dataKey?: string | number; value?: number | string; color?: string; payload?: Record<string, unknown> }
function ChartTooltipContent({ active, payload, className, labelKey, unit = "" }: {
  active?: boolean; payload?: TooltipItem[]; className?: string; labelKey?: string; unit?: string
}) {
  const { config } = useChart()
  if (!active || !payload?.length) return null
  const label = labelKey ? String(payload[0].payload?.[labelKey] ?? "") : ""
  return (
    <div className={cn("grid min-w-[12rem] gap-1.5 border border-line bg-surface px-3 py-2 text-xs shadow-[0_10px_24px_-12px_rgba(14,20,51,.4)]", className)}>
      {label && <div className="font-semibold text-ink">{label}</div>}
      {[...payload].reverse().map(item => {
        const c = config[String(item.dataKey)]
        return (
          <div key={String(item.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-ink-soft"><i className="inline-block size-2" style={{ background: c?.color ?? item.color }} />{c?.label ?? item.dataKey}</span>
            <span className="font-mono tabular-nums text-ink">{item.value}{unit}</span>
          </div>
        )
      })}
    </div>
  )
}
