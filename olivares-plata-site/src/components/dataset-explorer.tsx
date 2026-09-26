import { useMemo, useState } from "react"
import { BarChart3, Check, Copy, LineChart as LineIcon, Search, X } from "lucide-react"
import type { Block } from "@/content/types"
import { latest, type DatasetResult } from "@/lib/dataset-import"
import { ChartBlock } from "@/components/charts/charts"
import { SERIES } from "@/components/charts/data-charts"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"

const MAX_SERIES = SERIES.length
const isMexico = (l: string, c?: string) => c === "MEX" || /^m[eé]xico$/i.test(l)

/** Explore a general data table: pick rows and years, see the chart, copy it as a chart block. */
export function DatasetExplorer({ result, fileName }: { result: DatasetResult; fileName: string }) {
  const ds = result.dataset
  const [mode, setMode] = useState<"line" | "values">(ds?.timeSeries ? "line" : "values")
  const [q, setQ] = useState("")
  const [aggregates, setAggregates] = useState(false)
  const defaults = useMemo(() => {
    if (!ds) return []
    const mx = ds.rows.find(r => isMexico(r.label, r.code))
    const top = [...ds.rows].filter(r => !r.aggregate).sort((a, b) => (latest(b, ds.columns)?.value ?? 0) - (latest(a, ds.columns)?.value ?? 0))
    // Mexico alone when present (comparing it with India/China flattens its line); otherwise the 3 largest.
    return mx ? [mx.label] : top.slice(0, 3).map(r => r.label)
  }, [ds])
  const [picked, setPicked] = useState<string[]>(defaults)
  const [from, setFrom] = useState(0)
  // Time series: start on the latest year. Other tables: the first statistic column.
  const [to, setTo] = useState(ds ? (ds.timeSeries ? ds.columns.length - 1 : 0) : 0)
  const [topN, setTopN] = useState(15)
  const [order, setOrder] = useState<"desc" | "asc">("desc")
  const [copied, setCopied] = useState(false)

  if (!ds) return (
    <section className="grid gap-2 border border-line bg-surface p-6">
      <span className="text-lg font-semibold text-[#B3261E]">No se reconoció el archivo</span>
      <p className="m-0 text-sm text-ink-soft">No parece una plantilla de encuesta ni una tabla de datos. {result.problems.join(" ")}</p>
    </section>
  )

  const cols = ds.columns
  const pool = ds.rows.filter(r => aggregates || !r.aggregate)
  const matches = q.trim() ? pool.filter(r => (r.label + " " + (r.code ?? "")).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : []
  const toggle = (l: string) => setPicked(p => (p.includes(l) ? p.filter(x => x !== l) : p.length >= MAX_SERIES ? p : [...p, l]))

  const lastCol = cols[to]
  const block: Block = mode === "line"
    ? { kind: "line", id: "serie", question: `${ds.title}, ${cols[from]}–${cols[to]}`, x: cols.slice(from, to + 1),
        series: picked.map(l => ds.rows.find(r => r.label === l)!).filter(Boolean).map(r => ({ label: r.label, values: r.values.slice(from, to + 1) })),
        source: [ds.source, ds.updated && `actualizado ${date(ds.updated, { day: "numeric", month: "short", year: "numeric" })}`].filter(Boolean).join(", ") || fileName }
    : { kind: "values", id: "ranking", question: `${ds.title}${ds.timeSeries ? `, ${lastCol}` : ""}: los ${topN} ${order === "desc" ? "valores más altos" : "valores más bajos"}`,
        rows: pool.map(r => ({ label: r.label, value: r.values[to], highlight: isMexico(r.label, r.code) || picked.includes(r.label) }))
          .filter((r): r is { label: string; value: number; highlight: boolean } => r.value != null)
          .sort((a, b) => (order === "desc" ? b.value - a.value : a.value - b.value)).slice(0, topN),
        source: ds.source || fileName }

  const mx = ds.rows.find(r => isMexico(r.label, r.code))
  const mxRank = mx && mx.values[to] != null ? pool.filter(r => r.values[to] != null && (order === "desc" ? r.values[to]! > mx.values[to]! : r.values[to]! < mx.values[to]!)).length + 1 : null
  const hasNegative = ds.rows.some(r => r.values.some(v => v != null && v < 0))

  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(block, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked */ }
  }

  return (
    <section className="grid gap-5 border border-line bg-surface p-6" aria-label="Datos generales">
      <div className="grid gap-1">
        <span className="inline-flex items-center gap-2 text-lg font-semibold text-[#1B6B3A]"><Check size={20} />Tabla de datos detectada</span>
        <p className="m-0 text-sm text-ink-soft">
          <b className="text-ink">{ds.title}</b> · hoja «{ds.sheet}» · {ds.rows.length.toLocaleString("es-MX")} filas
          {ds.timeSeries && <> · {cols[0]}–{cols[cols.length - 1]}</>}
          {ds.source && <> · Fuente: {ds.source}</>}
          {ds.updated && <> · actualizado {date(ds.updated, { day: "numeric", month: "short", year: "numeric" })}</>}
        </p>
        {ds.aggregatesKnown && <p className="m-0 text-[13px] text-ink-soft">Las regiones y agrupaciones (Mundo, América Latina, ingreso alto…) se reconocieron por la hoja de metadatos y se excluyen del ranking salvo que las incluya.</p>}
        {result.problems.map(p => <p key={p} className="m-0 text-[13px] text-[#A2461A]">{p}</p>)}
        {mx && mxRank && <p className="m-0 text-sm">México en {cols[to]}: <b className="tabular-nums">{(mx.values[to]! < 0 ? "\u2212" : "") + Math.abs(mx.values[to]!).toLocaleString("es-MX")}</b>, lugar <b>{mxRank}</b> de {pool.filter(r => r.values[to] != null).length} {order === "desc" ? "de mayor a menor" : "de menor a mayor"}{aggregates ? " (con agregados)" : ""}.</p>}
        {hasNegative && <p className="m-0 text-[13px] text-ink-soft">Esta tabla tiene valores negativos (por ejemplo, más personas salen que entran). Las gráficas muestran el cero como referencia.</p>}
      </div>

      {/* Controls */}
      <div className="grid gap-4 border-y border-line py-4 lg:grid-cols-[auto_1fr_auto] lg:items-end">
        <div role="group" aria-label="Tipo de gráfica" className="flex gap-1">
          {ds.timeSeries && (
            <button type="button" aria-pressed={mode === "line"} onClick={() => setMode("line")}
              className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-xs border px-3 py-2 text-sm font-medium", mode === "line" ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}>
              <LineIcon size={15} />Evolución</button>)}
          <button type="button" aria-pressed={mode === "values"} onClick={() => setMode("values")}
            className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-xs border px-3 py-2 text-sm font-medium", mode === "values" ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}>
            <BarChart3 size={15} />Ranking</button>
        </div>

        <div className="grid gap-2">
          <span className="text-xs font-semibold text-ink-soft">{mode === "line" ? `Series (máximo ${MAX_SERIES})` : "Resaltar en el ranking"}</span>
          <div className="flex flex-wrap items-center gap-2">
            {picked.map((l, k) => (
              <button key={l} type="button" onClick={() => toggle(l)} aria-label={`Quitar ${l}`}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-line-strong bg-ground px-2.5 py-1.5 text-sm text-ink">
                {mode === "line" && <i className="inline-block size-2.5" style={{ background: SERIES[k] }} />}{l}<X size={13} />
              </button>))}
            <div className="relative">
              <label className="flex items-center gap-1.5 rounded-xs border border-line-strong bg-surface px-2.5">
                <Search size={14} className="text-ink-soft" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Agregar país o fila…" aria-label="Buscar fila"
                  className="w-44 border-0 bg-transparent py-1.5 text-sm text-ink outline-none" />
              </label>
              {matches.length > 0 && (
                <ul className="absolute left-0 top-full z-20 m-0 mt-1 grid w-64 list-none gap-0 border border-line bg-surface p-1 shadow-lg">
                  {matches.map(r => (
                    <li key={r.label}><button type="button" disabled={!picked.includes(r.label) && picked.length >= MAX_SERIES}
                      onClick={() => { toggle(r.label); setQ("") }}
                      className="flex w-full cursor-pointer justify-between gap-2 border-0 bg-transparent px-2 py-1.5 text-left text-sm text-ink hover:bg-accent disabled:opacity-40">
                      <span>{r.label}</span><span className="font-mono text-xs text-ink-soft">{r.code}{r.aggregate ? " · agregado" : ""}</span></button></li>))}
                </ul>)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {ds.timeSeries && mode === "line" && (
            <label className="grid gap-1 text-xs font-semibold text-ink-soft">Desde
              <select value={from} onChange={e => setFrom(Math.min(+e.target.value, to - 1))} className="rounded-xs border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink">
                {cols.map((c, i) => <option key={c} value={i}>{c}</option>)}</select></label>)}
          <label className="grid gap-1 text-xs font-semibold text-ink-soft">{mode === "line" ? "Hasta" : "Columna"}
            <select value={to} onChange={e => setTo(Math.max(+e.target.value, mode === "line" ? from + 1 : 0))} className="rounded-xs border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink">
              {cols.map((c, i) => <option key={c} value={i}>{c}</option>)}</select></label>
          {mode === "values" && (
            <div role="group" aria-label="Orden" className="flex gap-1 pb-0.5">
              {([["desc", "Mayores"], ["asc", "Menores"]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={order === k} onClick={() => setOrder(k)}
                  className={cn("cursor-pointer rounded-xs border px-2.5 py-1.5 text-sm font-medium", order === k ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}>{l}</button>))}
            </div>)}
          {mode === "values" && (
            <label className="grid gap-1 text-xs font-semibold text-ink-soft">Mostrar
              <select value={topN} onChange={e => setTopN(+e.target.value)} className="rounded-xs border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink">
                {[10, 15, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}</select></label>)}
          {ds.aggregatesKnown && (
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={aggregates} onChange={e => setAggregates(e.target.checked)} />Incluir agregados</label>)}
        </div>
      </div>

      <ChartBlock block={block} source="" />

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copy} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink">
          {copied ? <><Check size={15} />Copiado</> : <><Copy size={15} />Copiar gráfica (JSON)</>}</button>
        <span className="text-[13px] text-ink-soft">Esta gráfica se puede agregar a una página de encuesta como contexto (p. ej. población del estado).</span>
      </div>
    </section>
  )
}
