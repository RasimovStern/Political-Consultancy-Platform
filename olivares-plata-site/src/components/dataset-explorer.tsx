import { useMemo, useState } from "react"
import { BarChart3, Check, Copy, LineChart as LineIcon, ListTree, Search, X } from "lucide-react"
import type { Block } from "@/content/types"
import { latest, type DataRow, type DatasetResult } from "@/lib/dataset-import"
import { ChartBlock } from "@/components/charts/charts"
import { SERIES } from "@/components/charts/data-charts"
import { TableReadingPanel } from "@/components/table-reading"
import { CrossStatsPanel, SeriesStatsPanel } from "@/components/stats-panel"
import { fmtNum, fmtPct, fmtPts } from "@/lib/stats"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"

const MAX_SERIES = SERIES.length
const isMexico = (l: string, c?: string) => c === "MEX" || /^m[eé]xico$/i.test(l)
/** Indicators a reader of a Mexican consultancy's site most likely wants first. */
const FAVOURITES = ["SP.POP.TOTL", "NY.GDP.MKTP.KD.ZG", "NY.GDP.PCAP.CD", "FP.CPI.TOTL.ZG", "SL.UEM.TOTL.ZS", "SI.POV.GINI", "VC.IHR.PSRC.P5"]

const tab = (on: boolean) => cn("inline-flex cursor-pointer items-center gap-1.5 rounded-xs border px-3 py-2 text-sm font-medium", on ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")

/**
 * Explore a general data table: pick rows and years, see the chart and its statistics, copy it as a chart block.
 * Two shapes: many countries/states for one indicator (Evolución, Ranking) or one country with many
 * indicators (Indicador, Panorama by topic), where ranking indicators against each other would mix units.
 */
export function DatasetExplorer({ result, fileName }: { result: DatasetResult; fileName: string }) {
  const ds = result.dataset
  const indicators = ds?.kind === "indicators"
  const [mode, setMode] = useState<"line" | "values" | "panorama">(indicators ? "line" : ds?.timeSeries ? "line" : "values")
  const [q, setQ] = useState("")
  const [topic, setTopic] = useState("Todos")
  const [aggregates, setAggregates] = useState(false)
  const defaults = useMemo(() => {
    if (!ds) return []
    if (indicators) {
      const fav = FAVOURITES.map(c => ds.rows.find(r => r.code === c)).find(r => r && r.values.some(v => v != null))
      const most = [...ds.rows].sort((a, b) => b.values.filter(v => v != null).length - a.values.filter(v => v != null).length)[0]
      return [(fav ?? most).label]
    }
    const mx = ds.rows.find(r => isMexico(r.label, r.code))
    const top = [...ds.rows].filter(r => !r.aggregate).sort((a, b) => (latest(b, ds.columns)?.value ?? 0) - (latest(a, ds.columns)?.value ?? 0))
    // Mexico alone when present (comparing it with India/China flattens its line); otherwise the 3 largest.
    return mx ? [mx.label] : top.slice(0, 3).map(r => r.label)
  }, [ds, indicators])
  const [picked, setPicked] = useState<string[]>(defaults)
  const cols = ds?.columns ?? []
  // Indicator tables start where the chosen indicator has data; others show the whole range.
  const firstWithData = (rows: DataRow[]) => Math.max(0, Math.min(...rows.map(r => r.values.findIndex(v => v != null)).filter(i => i >= 0)))
  const [from, setFrom] = useState(() => (ds && indicators ? firstWithData(ds.rows.filter(r => defaults.includes(r.label))) : 0))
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

  const byLabel = (l: string) => ds.rows.find(r => r.label === l)
  const pool = ds.rows.filter(r => aggregates || !r.aggregate)
  const topics = indicators ? [...new Map(ds.rows.map(r => [r.topic!, 0])).keys()].sort((a, b) => a.localeCompare(b, "es")) : []
  const inTopic = (r: DataRow) => topic === "Todos" || r.topic === topic
  const matches = q.trim() ? pool.filter(r => inTopic(r) && (r.label + " " + (r.code ?? "")).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 10) : []
  const pickedRows = picked.map(byLabel).filter((r): r is DataRow => !!r)
  const unitOfPicked = indicators ? pickedRows[0]?.unit : ds.unit

  const toggle = (l: string) => {
    const r = byLabel(l)
    if (indicators && r && !picked.includes(l)) {
      // Indicators with another unit replace the chart instead of sharing an axis with it.
      const same = pickedRows.length && pickedRows.every(p => (p.unit ?? "") === (r.unit ?? ""))
      const next = same && picked.length < MAX_SERIES ? [...picked, l] : [l]
      setPicked(next); setFrom(firstWithData(next.map(byLabel).filter((x): x is DataRow => !!x))); return
    }
    setPicked(p => (p.includes(l) ? p.filter(x => x !== l) : p.length >= MAX_SERIES ? p : [...p, l]))
  }
  const source = [ds.source, ds.updated && `actualizado ${date(ds.updated, { day: "numeric", month: "short", year: "numeric" })}`].filter(Boolean).join(", ") || fileName

  const lastCol = cols[to]
  const rankRows = pool.map(r => ({ label: r.label, value: r.values[to] })).filter((r): r is { label: string; value: number } => r.value != null)
  const block: Block | null = mode === "line"
    ? { kind: "line", id: "serie", question: indicators ? (pickedRows.length === 1 ? `${ds.entity}: ${pickedRows[0].label}, ${cols[from]}–${cols[to]}` : `${ds.entity}, ${cols[from]}–${cols[to]}`) : `${ds.title}, ${cols[from]}–${cols[to]}`,
        x: cols.slice(from, to + 1), series: pickedRows.map(r => ({ label: r.label, values: r.values.slice(from, to + 1) })), source }
    : mode === "values"
      ? { kind: "values", id: "ranking", question: `${ds.title}${ds.timeSeries ? `, ${lastCol}` : ""}: los ${topN} ${order === "desc" ? "valores más altos" : "valores más bajos"}`,
          rows: pool.map(r => ({ label: r.label, value: r.values[to], highlight: isMexico(r.label, r.code) || picked.includes(r.label) }))
            .filter((r): r is { label: string; value: number; highlight: boolean } => r.value != null)
            .sort((a, b) => (order === "desc" ? b.value - a.value : a.value - b.value)).slice(0, topN),
          source: ds.source || fileName }
      : null

  const copy = async () => {
    if (!block) return
    try { await navigator.clipboard.writeText(JSON.stringify(block, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked */ }
  }

  // Panorama: every indicator of the topic with its latest value and recent change.
  const panorama = mode === "panorama" ? pool.filter(r => inTopic(r) && (!q.trim() || r.label.toLowerCase().includes(q.trim().toLowerCase())))
    .map(r => {
      const l = latest(r, cols); if (!l) return null
      const li = cols.indexOf(l.column), back = r.values.slice(0, li + 1).map((v, i) => (v != null && +cols[li] - +cols[i] >= 10 ? i : -1)).filter(i => i >= 0).pop()
      const base = back != null ? r.values[back]! : null
      const pct = /%/.test(r.unit ?? "")
      return { r, l, change: base == null ? null : pct ? l.value - base : base !== 0 ? (l.value - base) / Math.abs(base) : null, since: back != null ? cols[back] : null, pct }
    }).filter((x): x is NonNullable<typeof x> => !!x) : []

  return (
    <div className="grid gap-6">
      <TableReadingPanel reading={ds.reading}>
        {result.problems.map(p => <p key={p} className="m-0 text-[13px] text-[#A2461A]">{p}</p>)}
      </TableReadingPanel>

      <section className="grid gap-5 border border-line bg-surface p-6" aria-label="Datos generales">
        <div className="grid gap-1">
          <span className="inline-flex items-center gap-2 text-lg font-semibold text-[#1B6B3A]"><Check size={20} />{indicators ? "Tabla de indicadores" : "Tabla de datos"}: {ds.title}</span>
          <p className="m-0 text-sm text-ink-soft">
            hoja «{ds.sheet}» · {ds.rows.length.toLocaleString("es-MX")} filas{ds.timeSeries && <> · {cols[0]}–{cols[cols.length - 1]}</>}
            {ds.source && <> · Fuente: {ds.source}</>}{ds.updated && <> · actualizado {date(ds.updated, { day: "numeric", month: "short", year: "numeric" })}</>}
          </p>
        </div>

        {/* Controls */}
        <div className="grid gap-4 border-y border-line py-4 lg:grid-cols-[auto_1fr_auto] lg:items-end">
          <div role="group" aria-label="Vista" className="flex flex-wrap gap-1">
            {ds.timeSeries && <button type="button" aria-pressed={mode === "line"} onClick={() => setMode("line")} className={tab(mode === "line")}><LineIcon size={15} />{indicators ? "Indicador" : "Evolución"}</button>}
            {indicators
              ? <button type="button" aria-pressed={mode === "panorama"} onClick={() => setMode("panorama")} className={tab(mode === "panorama")}><ListTree size={15} />Panorama</button>
              : <button type="button" aria-pressed={mode === "values"} onClick={() => setMode("values")} className={tab(mode === "values")}><BarChart3 size={15} />Ranking</button>}
          </div>

          <div className="grid gap-2">
            {indicators && (
              <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-soft">Tema
                <select value={topic} onChange={e => setTopic(e.target.value)} className="rounded-xs border border-line-strong bg-surface px-2 py-1.5 text-sm font-normal text-ink">
                  <option>Todos</option>{topics.map(t => <option key={t}>{t}</option>)}</select>
                <span className="font-normal">{pool.filter(inTopic).length.toLocaleString("es-MX")} indicadores</span>
              </label>)}
            <span className="text-xs font-semibold text-ink-soft">{mode === "panorama" ? "Filtrar la lista" : mode === "line" ? (indicators ? "Indicadores en la gráfica (misma unidad)" : `Series (máximo ${MAX_SERIES})`) : "Resaltar en el ranking"}</span>
            <div className="flex flex-wrap items-center gap-2">
              {mode !== "panorama" && picked.map((l, k) => (
                <button key={l} type="button" onClick={() => toggle(l)} aria-label={`Quitar ${l}`}
                  className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-xs border border-line-strong bg-ground px-2.5 py-1.5 text-left text-sm text-ink">
                  {mode === "line" && <i className="inline-block size-2.5 flex-none" style={{ background: SERIES[k] }} />}<span className="truncate">{l}</span><X size={13} className="flex-none" />
                </button>))}
              <div className="relative">
                <label className="flex items-center gap-1.5 rounded-xs border border-line-strong bg-surface px-2.5">
                  <Search size={14} className="text-ink-soft" />
                  <input value={q} onChange={e => setQ(e.target.value)} placeholder={indicators ? "Buscar indicador (p. ej. GDP, population, unemployment)…" : "Agregar país o fila…"} aria-label="Buscar fila"
                    className={cn("border-0 bg-transparent py-1.5 text-sm text-ink outline-none", indicators ? "w-72" : "w-44")} />
                </label>
                {mode !== "panorama" && matches.length > 0 && (
                  <ul className="absolute left-0 top-full z-20 m-0 mt-1 grid w-[min(28rem,80vw)] list-none gap-0 border border-line bg-surface p-1 shadow-lg">
                    {matches.map(r => { const l = latest(r, cols); return (
                      <li key={r.label}><button type="button" disabled={!indicators && !picked.includes(r.label) && picked.length >= MAX_SERIES}
                        onClick={() => { toggle(r.label); setQ("") }}
                        className="flex w-full cursor-pointer justify-between gap-3 border-0 bg-transparent px-2 py-1.5 text-left text-sm text-ink hover:bg-accent disabled:opacity-40">
                        <span>{r.label}</span><span className="flex-none font-mono text-xs text-ink-soft">{indicators ? (l ? `${fmtNum(l.value, r.unit)} · ${l.column}` : "sin datos") : `${r.code ?? ""}${r.aggregate ? " · agregado" : ""}`}</span></button></li>) })}
                  </ul>)}
              </div>
            </div>
          </div>

          {mode !== "panorama" && (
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
              {ds.aggregatesKnown && !indicators && (
                <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={aggregates} onChange={e => setAggregates(e.target.checked)} />Incluir agregados</label>)}
            </div>)}
        </div>

        {block && <ChartBlock block={block} source="" />}

        {/* What the indicator measures */}
        {indicators && mode === "line" && pickedRows.filter(r => r.note).map(r => (
          <p key={r.label} className="m-0 max-w-[90ch] text-[13px] leading-relaxed text-ink-soft"><b className="text-ink">{r.label}</b> ({r.code}): {r.note}{r.org && <> Fuente original: {r.org.split(/[.,;]/)[0]}.</>}</p>))}

        {mode === "line" && <SeriesStatsPanel series={pickedRows.map(r => ({ label: r.label, values: r.values.slice(from, to + 1) }))} cols={cols.slice(from, to + 1)} unit={unitOfPicked} units={pickedRows.map(r => (indicators ? r.unit : ds.unit))} />}
        {mode === "values" && <CrossStatsPanel rows={rankRows} column={`${ds.title}${ds.timeSeries ? `, ${lastCol}` : ""}`} unit={ds.unit}
          highlight={[...new Set([...ds.rows.filter(r => isMexico(r.label, r.code)).map(r => r.label), ...picked])]} noun={ds.aggregatesKnown ? (aggregates ? "filas" : "países") : "filas"} />}

        {mode === "panorama" && (
          <div className="grid gap-2">
            <p className="m-0 text-sm text-ink-soft">{panorama.length.toLocaleString("es-MX")} indicadores con datos{topic !== "Todos" ? ` en ${topic}` : ""}. El cambio es contra el dato de al menos 10 años antes (en puntos cuando el indicador ya es un porcentaje). Clic en una fila para verla en la gráfica.</p>
            <div className="max-h-[32rem] overflow-auto border border-line">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 bg-ground"><tr>{["Indicador", "Tema", "Último dato", "Cambio en ~10 años"].map((h, i) => <th key={h} className={cn("border-b border-line-strong px-3 py-2 font-semibold", i > 1 ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
                <tbody>{panorama.slice(0, 200).map(({ r, l, change, since, pct }) => (
                  <tr key={r.label} onClick={() => { setPicked([r.label]); setFrom(firstWithData([r])); setMode("line") }} className="cursor-pointer align-top hover:bg-accent">
                    <td className="border-b border-line px-3 py-1.5">{r.label}</td>
                    <td className="whitespace-nowrap border-b border-line px-3 py-1.5 text-ink-soft">{r.topic}</td>
                    <td className="whitespace-nowrap border-b border-line px-3 py-1.5 text-right font-mono text-[13px] tabular-nums">{fmtNum(l.value, r.unit)} <span className="text-ink-soft">({l.column})</span></td>
                    <td className={cn("whitespace-nowrap border-b border-line px-3 py-1.5 text-right font-mono text-[13px] tabular-nums", change != null && change < 0 && "text-[#A2461A]")}>{change == null ? "—" : `${pct ? fmtPts(change) : fmtPct(change)} desde ${since}`}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            {panorama.length > 200 && <p className="m-0 text-[13px] text-ink-soft">Se muestran 200; use el tema o la búsqueda para acotar.</p>}
          </div>)}

        {block && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink">
              {copied ? <><Check size={15} />Copiado</> : <><Copy size={15} />Copiar gráfica (JSON)</>}</button>
            <span className="text-[13px] text-ink-soft">Esta gráfica se puede agregar a una página de encuesta como contexto (p. ej. población del estado).</span>
          </div>)}
      </section>
    </div>
  )
}

