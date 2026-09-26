import { Sigma } from "lucide-react"
import { changeText, crossStats, describeSeries, fmtNum, fmtPct, fmtPts, fmtSigned, isPctUnit, seriesStats, standing } from "@/lib/stats"
import { SERIES } from "@/components/charts/data-charts"

/** Statistics table for the lines on the chart: one column per series. */
export function SeriesStatsPanel({ series, cols, unit, units }: { series: { label: string; values: (number | null)[]; color?: string }[]; cols: string[]; unit?: string; units?: (string | undefined)[] }) {
  const all = series.map((s, i) => ({ label: s.label, color: s.color ?? SERIES[i], unit: units?.[i] ?? unit, st: seriesStats(s.values, cols) })).filter(x => x.st)
  if (!all.length) return null
  const years = cols.every(c => /^(19|20)\d{2}$/.test(c))
  const rows: [string, (x: (typeof all)[number]) => string][] = [
    ["Primer dato", x => `${fmtNum(x.st!.first.v, x.unit)} (${x.st!.first.col})`],
    ["Último dato", x => `${fmtNum(x.st!.last.v, x.unit)} (${x.st!.last.col})`],
    ["Cambio total", x => changeText(x.st!, x.unit)],
    ...(years && all.some(x => !isPctUnit(x.unit)) ? [["Crecimiento anual promedio", (x: (typeof all)[number]) => (isPctUnit(x.unit) ? "—" : fmtPct(x.st!.cagr, 2))] as [string, (x: (typeof all)[number]) => string]] : []),
    ["Mínimo", x => `${fmtNum(x.st!.min.v, x.unit)} (${x.st!.min.col})`],
    ["Máximo", x => `${fmtNum(x.st!.max.v, x.unit)} (${x.st!.max.col})`],
    ["Promedio", x => fmtNum(x.st!.mean, x.unit)],
    ["Mediana", x => fmtNum(x.st!.median, x.unit)],
    ["Desviación estándar", x => fmtNum(x.st!.sd, x.unit)],
    ["Tendencia lineal", x => (x.st!.slope == null ? "—" : `${fmtSigned(x.st!.slope, x.unit)} por ${years ? "año" : "columna"} · R² ${x.st!.r2!.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)],
    ["Mayor alza", x => (x.st!.rise ? `${isPctUnit(x.unit) ? fmtPts(x.st!.rise.delta) : fmtSigned(x.st!.rise.delta, x.unit)} en ${x.st!.rise.col}` : "—")],
    ["Mayor baja", x => (x.st!.fall ? `${isPctUnit(x.unit) ? fmtPts(x.st!.fall.delta) : fmtSigned(x.st!.fall.delta, x.unit)} en ${x.st!.fall.col}` : "—")],
    ["Datos disponibles", x => `${x.st!.n} de ${x.st!.total} ${years ? "años" : "columnas"}`],
  ]
  return (
    <section aria-label="Estadísticas" className="grid gap-3">
      <h4 className="m-0 flex items-center gap-2 text-base font-semibold"><Sigma size={16} className="text-navy" />Estadísticas del periodo {cols[0]}–{cols[cols.length - 1]}</h4>
      <div className="grid gap-1.5">
        {all.map(x => <p key={x.label} className="m-0 max-w-[90ch] text-[15px] leading-relaxed"><i className="mr-2 inline-block size-2.5 align-middle" style={{ background: x.color }} />{describeSeries(x.label, x.st!, x.unit)}</p>)}
      </div>
      <div className="overflow-x-auto border border-line">
        <table className="w-full border-collapse text-sm">
          <thead><tr><th className="border-b border-line-strong bg-ground px-3 py-2 text-left font-semibold">Medida</th>
            {all.map(x => <th key={x.label} className="min-w-[10rem] border-b border-line-strong bg-ground px-3 py-2 text-right font-semibold"><i className="mr-1.5 inline-block size-2" style={{ background: x.color }} />{x.label.length > 42 ? x.label.slice(0, 40) + "…" : x.label}</th>)}</tr></thead>
          <tbody>{rows.map(([name, f]) => (
            <tr key={name}><td className="border-b border-line px-3 py-1.5 text-ink-soft">{name}</td>
              {all.map(x => <td key={x.label} className="border-b border-line px-3 py-1.5 text-right font-mono text-[13px] tabular-nums">{f(x)}</td>)}</tr>))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Distribution of one column across rows, and where the highlighted rows stand. */
export function CrossStatsPanel({ rows, column, unit, highlight, noun = "filas" }: { rows: { label: string; value: number }[]; column: string; unit?: string; highlight: string[]; noun?: string }) {
  const st = crossStats(rows); if (!st) return null
  const who = highlight.map(l => ({ l, s: standing(rows, l), v: rows.find(r => r.label === l)?.value })).filter(x => x.s)
  const cells: [string, string][] = [
    [`${noun[0].toUpperCase() + noun.slice(1)} con dato`, st.n.toLocaleString("es-MX")],
    ["Promedio", fmtNum(st.mean, unit)], ["Mediana", fmtNum(st.median, unit)],
    ["Mitad central (Q1–Q3)", `${fmtNum(st.q1, unit)} – ${fmtNum(st.q3, unit)}`],
    ["Mínimo", `${fmtNum(st.min.v, unit)} · ${st.min.label}`], ["Máximo", `${fmtNum(st.max.v, unit)} · ${st.max.label}`],
    ["Desviación estándar", fmtNum(st.sd, unit)],
    ...(st.topShare != null && !isPctUnit(unit) ? [["Suma", fmtNum(st.sum, unit)] as [string, string], ["Peso de los 10 mayores", fmtPct(st.topShare).replace("+", "")] as [string, string]] : []),
  ]
  return (
    <section aria-label="Estadísticas" className="grid gap-3">
      <h4 className="m-0 flex items-center gap-2 text-base font-semibold"><Sigma size={16} className="text-navy" />Estadísticas de {column}</h4>
      {who.map(x => (
        <p key={x.l} className="m-0 max-w-[90ch] text-[15px] leading-relaxed">
          <b>{x.l}</b>: {fmtNum(x.v!, unit)}, lugar <b>{x.s!.rank}</b> de {x.s!.of} de mayor a menor; está por encima del {Math.round(x.s!.percentile * 100)}% de {/as$|es$/.test(noun) && noun !== "países" ? "las" : "los"} {noun}
          {x.s!.vsMedian != null && isFinite(x.s!.vsMedian) && st.median > 0 && x.v! > 0 ? ` y es ${x.s!.vsMedian.toLocaleString("es-MX", { maximumFractionDigits: 1 })} veces la mediana` : ""}
          {st.topShare != null && !isPctUnit(unit) && x.v! > 0 ? `; equivale al ${fmtPct(x.v! / st.sum).replace("+", "")} de la suma` : ""}.
        </p>))}
      <dl className="m-0 grid gap-x-6 gap-y-0 border border-line sm:grid-cols-2 lg:grid-cols-3">
        {cells.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 border-b border-line px-3 py-1.5">
            <dt className="text-sm text-ink-soft">{k}</dt><dd className="m-0 text-right font-mono text-[13px] tabular-nums">{v}</dd></div>))}
      </dl>
    </section>
  )
}
