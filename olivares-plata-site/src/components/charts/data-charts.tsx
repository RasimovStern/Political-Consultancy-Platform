import { useEffect, useId, useMemo, useRef, useState } from "react"
import type { Block } from "@/content/types"
import { Frame } from "@/components/charts/charts"
import { cn } from "@/lib/utils"

/* Categorical order from the dataviz reference palette (validated, adjacent pairs, light surface).
 * Max 6 series; every line carries a direct end label + legend + table view (contrast relief). */
export const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300"]

const full = (n: number) => (n < 0 ? "\u2212" : "") + Math.abs(n).toLocaleString("es-MX")
const abs = (n: number) => {
  const a = Math.abs(n)
  return a >= 1e9 ? `${(a / 1e9).toLocaleString("es-MX", { maximumFractionDigits: 1 })} mil M`
    : a >= 1e6 ? `${(a / 1e6).toLocaleString("es-MX", { maximumFractionDigits: 1 })} M`
    : a >= 1e4 ? `${(a / 1e3).toLocaleString("es-MX", { maximumFractionDigits: 0 })} mil`
    : a.toLocaleString("es-MX", { maximumFractionDigits: 2 })
}
/** Compact es-MX number with a true minus sign (−108 mil), so negative values read clearly. */
export const compact = (n: number) => (n < 0 ? "\u2212" : "") + abs(n)

/** Round ticks over [min, max]; the range always includes 0 so the baseline is honest. */
function niceTicks(min: number, max: number, count = 4) {
  const lo = Math.min(0, min), hi = Math.max(0, max)
  if (hi - lo === 0) return [0, 1]
  const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)!
  const start = Math.floor(lo / step) * step, end = Math.ceil(hi / step) * step
  return Array.from({ length: Math.round((end - start) / step) + 1 }, (_, i) => +(start + i * step).toPrecision(12))
}

const pctFmt = (n: number) => `${n.toLocaleString("es-MX", { maximumFractionDigits: 1 })}%`
const fmtFor = (format?: "pct") => (format === "pct" ? { short: pctFmt, long: pctFmt } : { short: compact, long: full })

/* ---------------- Line chart (time series) ---------------- */
export function LineChart({ b, source }: { b: Extract<Block, { kind: "line" }>; source: string }) {
  const f = fmtFor(b.format)
  const colorOf = (k: number) => b.series[k]?.color ?? SERIES[k]
  // Size the SVG to its container so text stays 11–12px on phones instead of scaling down.
  const wrap = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(760)
  useEffect(() => {
    const el = wrap.current; if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))))
    ro.observe(el); return () => ro.disconnect()
  }, [])
  const narrow = W < 520
  const H = narrow ? 240 : 300
  const series = b.series.slice(0, SERIES.length)
  const vals = series.flatMap(s => s.values.filter((v): v is number => v != null))
  const ticks = niceTicks(vals.length ? Math.min(...vals) : 0, vals.length ? Math.max(...vals) : 0)
  const yMin = ticks[0], yMax = ticks[ticks.length - 1]
  // Left margin fits the widest tick label (e.g. "−600 mil") so the minus sign is never clipped.
  const m = { t: 14, r: narrow ? 74 : 128, b: 30, l: Math.max(40, Math.max(...ticks.map(t => f.short(t).length)) * 6.6 + 14) }
  const iw = W - m.l - m.r, ih = H - m.t - m.b
  const x = (i: number) => m.l + (b.x.length <= 1 ? iw / 2 : (i / (b.x.length - 1)) * iw)
  const y = (v: number) => m.t + ih - ((v - yMin) / (yMax - yMin)) * ih
  const [hover, setHover] = useState<number | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const tid = useId()

  const paths = useMemo(() => series.map(s => {
    let d = "", pen = false
    s.values.forEach((v, i) => { if (v == null) { pen = false; return } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true })
    return d
  }), [series, yMin, yMax, b.x.length, W])  // eslint-disable-line react-hooks/exhaustive-deps

  // End labels: last non-null point of each series, nudged apart so they never overlap.
  const ends = series.map((s, k) => {
    let i = s.values.length - 1; while (i >= 0 && s.values[i] == null) i--
    return { k, i, v: i >= 0 ? s.values[i]! : 0, y: i >= 0 ? y(s.values[i]!) : 0 }
  }).filter(e => e.i >= 0).sort((a, c) => a.y - c.y)
  for (let j = 1; j < ends.length; j++) if (ends[j].y - ends[j - 1].y < 16) ends[j].y = ends[j - 1].y + 16

  const xLabelEvery = Math.max(1, Math.ceil(b.x.length / (narrow ? 4 : 8)))
  const showX = (i: number) => i === b.x.length - 1 || (i % xLabelEvery === 0 && b.x.length - 1 - i >= xLabelEvery * 0.6)
  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W
    const i = Math.round(((px - m.l) / iw) * (b.x.length - 1)); setHover(i >= 0 && i < b.x.length ? i : null)
  }

  return (
    <Frame id={b.id} question={b.question} source={source} unit={b.unit ?? null}
      table={{ head: [b.unit ? `Año (${b.unit})` : "Año", ...series.map(s => s.label)], rows: b.x.map((xl, i) => [xl, ...series.map(s => (s.values[i] == null ? "—" : f.long(s.values[i]!)))]) }}>
      <div className="grid gap-3">
        {series.length > 1 && (
          <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-sm" aria-label="Series">
            {series.map((s, k) => <li key={s.label} className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-4" style={{ background: colorOf(k) }} />{s.label}</li>)}
          </ul>)}
        <div ref={wrap} className="relative">
          <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="block w-full touch-none select-none" role="img"
            aria-label={`${b.question}. ${series.map(s => s.label).join(", ")}, ${b.x[0]}–${b.x[b.x.length - 1]}.`}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)} aria-describedby={tid}>
            {ticks.map(t => (
              <g key={t}>
                <line x1={m.l} x2={m.l + iw} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--color-ink)" : "var(--color-line)"} strokeOpacity={t === 0 ? 0.55 : 1} strokeWidth={1} />
                <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--color-ink-soft)" className="tabular-nums">{f.short(t)}</text>
              </g>))}
            {b.x.map((xl, i) => showX(i) ? (
              <text key={xl} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-ink-soft)">{xl}</text>) : null)}
            {paths.map((d, k) => <path key={k} d={d} fill="none" stroke={colorOf(k)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
            {ends.map(e => (
              <g key={e.k}>
                <circle cx={x(e.i)} cy={y(e.v)} r={4} fill={colorOf(e.k)} stroke="#fff" strokeWidth={2} />
                <text x={x(e.i) + 10} y={e.y} dy="0.32em" fontSize={12} fontWeight={600} fill="var(--color-ink)">{series[e.k].label.length > (narrow ? 9 : 16) ? series[e.k].label.slice(0, narrow ? 8 : 15) + "…" : series[e.k].label}</text>
              </g>))}
            {hover != null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke="var(--color-ink)" strokeOpacity={0.35} />
                {series.map((s, k) => s.values[hover] == null ? null : <circle key={k} cx={x(hover)} cy={y(s.values[hover]!)} r={4} fill={colorOf(k)} stroke="#fff" strokeWidth={2} />)}
              </g>)}
            {/* Wide invisible hit area */}
            <rect x={m.l} y={m.t} width={iw} height={ih} fill="transparent" />
          </svg>
          {hover != null && (
            <div id={tid} role="tooltip" className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-xs bg-night px-3 py-2 text-xs text-cream shadow-lg"
              style={{ left: `${Math.min(78, (x(hover) / W) * 100)}%`, transform: "translateX(-50%)" }}>
              <div className="mb-1 font-semibold">{b.x[hover]}</div>
              {series.map((s, k) => (
                <div key={s.label} className="flex items-center justify-between gap-4 tabular-nums">
                  <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2" style={{ background: colorOf(k) }} />{s.label}</span>
                  <span>{s.values[hover] == null ? "—" : f.long(s.values[hover]!)}</span>
                </div>))}
            </div>)}
        </div>
      </div>
    </Frame>
  )
}

/* ---------------- Ranking (supports negative values: bars grow left/right from zero) ---------------- */
export function ValueBars({ b, source }: { b: Extract<Block, { kind: "values" }>; source: string }) {
  const f = fmtFor(b.format)
  const lo = Math.min(0, ...b.rows.map(r => r.value)), hi = Math.max(0, ...b.rows.map(r => r.value))
  const span = hi - lo || 1
  const zero = (-lo / span) * 100            // % position of the zero line inside the bar track
  const diverging = lo < 0
  return (
    <Frame id={b.id} question={b.question} source={source} unit={b.unit ?? null}
      table={{ head: ["", b.unit ?? "Valor"], rows: b.rows.map(r => [r.note ? `${r.label} (${r.note})` : r.label, f.long(r.value)]) }}>
      <ol className="m-0 grid list-none gap-[6px] p-0">
        {b.rows.map((r, i) => {
          const w = (Math.abs(r.value) / span) * 100
          const left = r.value < 0 ? zero - w : zero
          return (
            <li key={r.label + (r.note ?? "")} title={`${r.label}${r.note ? ` (${r.note})` : ""}: ${f.long(r.value)}`} className="grid grid-cols-[2ch_minmax(6.5rem,30%)_1fr_9.5ch] items-center gap-3 text-sm">
              <span className="text-right font-mono text-xs text-ink-soft tabular-nums">{i + 1}</span>
              <span className={cn("leading-tight", r.highlight && "font-semibold")}>{r.label}{r.note && <span className="block text-xs font-normal text-ink-soft">{r.note}</span>}</span>
              <span className="relative block h-5">
                {diverging && <span aria-hidden className="absolute inset-y-[-3px] w-px bg-ink/55" style={{ left: `${zero}%` }} />}
                <span className={cn("absolute inset-y-0 block animate-[grow_.7s_cubic-bezier(.2,.7,.2,1)_both]", r.value < 0 ? "origin-right rounded-l-[2px]" : "origin-left rounded-r-[2px]")}
                  style={{ left: `${left}%`, width: `${w}%`, minWidth: 2,
                    background: r.color ?? (r.highlight ? "var(--color-gold)" : r.value < 0 ? "var(--color-signal)" : "var(--color-navy)") }} />
              </span>
              <span className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums">{f.short(r.value)}</span>
            </li>)
        })}
      </ol>
      {diverging && (
        <p className="m-0 flex flex-wrap gap-4 text-xs text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 bg-navy" />Positivo</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 bg-signal" />Negativo</span>
        </p>)}
    </Frame>
  )
}
