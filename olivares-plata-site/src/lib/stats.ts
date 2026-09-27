/**
 * Descriptive statistics for the /admin explorers: one series over time, or one column across rows.
 * Pure functions; nulls are gaps, never zeros.
 */

export type Point = { col: string; v: number }

export type SeriesStats = {
  n: number; total: number                   // columns with data / columns in range
  first: Point; last: Point
  change: number; changePct: number | null   // last − first, and relative to |first|
  cagr: number | null                        // compound annual growth, when columns are years and values stay positive
  min: Point; max: Point
  mean: number; median: number; sd: number
  slope: number | null; r2: number | null    // least-squares trend per column step (per year for a time series)
  rise: { col: string; delta: number; pct: number | null } | null   // largest step up between consecutive data points
  fall: { col: string; delta: number; pct: number | null } | null
  lastStep: { from: string; delta: number; pct: number | null } | null
}

const quant = (sorted: number[], p: number) => {
  if (!sorted.length) return NaN
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo)
}
const isYear = (s: string) => /^(19|20)\d{2}$/.test(s)

export function seriesStats(values: (number | null)[], cols: string[]): SeriesStats | null {
  const pts: Point[] = values.map((v, i) => (v == null || !isFinite(v) ? null : { col: cols[i], v })).filter((p): p is Point => !!p)
  if (!pts.length) return null
  const vs = pts.map(p => p.v), sorted = [...vs].sort((a, b) => a - b)
  const mean = vs.reduce((a, b) => a + b, 0) / vs.length
  const sd = Math.sqrt(vs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, vs.length - 1))
  const first = pts[0], last = pts[pts.length - 1]
  const years = pts.every(p => isYear(p.col))
  const xs = pts.map(p => (years ? +p.col : cols.indexOf(p.col)))
  let slope: number | null = null, r2: number | null = null
  if (pts.length >= 3) {
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), sxy = xs.reduce((a, x, i) => a + (x - mx) * (vs[i] - mean), 0)
    const syy = vs.reduce((a, v) => a + (v - mean) ** 2, 0)
    if (sxx > 0) { slope = sxy / sxx; r2 = syy > 0 ? (sxy * sxy) / (sxx * syy) : 1 }
  }
  const span = years ? +last.col - +first.col : 0
  const cagr = years && span > 0 && first.v > 0 && last.v > 0 ? (last.v / first.v) ** (1 / span) - 1 : null
  let rise: SeriesStats["rise"] = null, fall: SeriesStats["fall"] = null
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].v - pts[i - 1].v, pct = pts[i - 1].v !== 0 ? d / Math.abs(pts[i - 1].v) : null
    if (d > 0 && (!rise || d > rise.delta)) rise = { col: pts[i].col, delta: d, pct }
    if (d < 0 && (!fall || d < fall.delta)) fall = { col: pts[i].col, delta: d, pct }
  }
  const prev = pts[pts.length - 2]
  return {
    n: pts.length, total: cols.length, first, last,
    change: last.v - first.v, changePct: first.v !== 0 ? (last.v - first.v) / Math.abs(first.v) : null, cagr,
    min: pts.reduce((a, p) => (p.v < a.v ? p : a)), max: pts.reduce((a, p) => (p.v > a.v ? p : a)),
    mean, median: quant(sorted, 0.5), sd, slope, r2, rise, fall,
    lastStep: prev ? { from: prev.col, delta: last.v - prev.v, pct: prev.v !== 0 ? (last.v - prev.v) / Math.abs(prev.v) : null } : null,
  }
}

export type CrossStats = {
  n: number; sum: number; mean: number; median: number; q1: number; q3: number; sd: number
  min: { label: string; v: number }; max: { label: string; v: number }
  topShare: number | null   // share of the sum held by the top 10 (only when all values are positive)
}

export function crossStats(rows: { label: string; value: number }[]): CrossStats | null {
  if (!rows.length) return null
  const vs = rows.map(r => r.value), sorted = [...vs].sort((a, b) => a - b)
  const sum = vs.reduce((a, b) => a + b, 0), mean = sum / vs.length
  const sd = Math.sqrt(vs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, vs.length - 1))
  const byVal = [...rows].sort((a, b) => b.value - a.value)
  const positive = vs.every(v => v >= 0) && sum > 0
  return {
    n: rows.length, sum, mean, median: quant(sorted, 0.5), q1: quant(sorted, 0.25), q3: quant(sorted, 0.75), sd,
    min: { label: byVal[byVal.length - 1].label, v: byVal[byVal.length - 1].value }, max: { label: byVal[0].label, v: byVal[0].value },
    topShare: positive && rows.length > 10 ? byVal.slice(0, 10).reduce((a, r) => a + r.value, 0) / sum : null,
  }
}

/** Position of one row: rank from the top, percentile (share of rows it is above), and ratio to the median. */
export function standing(rows: { label: string; value: number }[], label: string) {
  const me = rows.find(r => r.label === label); if (!me) return null
  const above = rows.filter(r => r.value > me.value).length, below = rows.filter(r => r.value < me.value).length
  const med = crossStats(rows)!.median
  return { rank: above + 1, of: rows.length, percentile: rows.length > 1 ? below / (rows.length - 1) : 1, vsMedian: med !== 0 ? me.value / med : null }
}

/* ---------------- formatting (es-MX) ---------------- */

const MINUS = "−"
/** 131,946,900 → «131.9 millones»; 0.0213 → «0.02»; keeps sign with a true minus. */
export function fmtNum(v: number, unit?: string): string {
  const pct = unit && /%|percent|porcentaje/i.test(unit)
  const a = Math.abs(v), sign = v < 0 ? MINUS : ""
  if (pct) return sign + a.toLocaleString("es-MX", { maximumFractionDigits: a < 10 ? 2 : 1 }) + "%"
  if (a >= 1e12) return sign + (a / 1e12).toLocaleString("es-MX", { maximumFractionDigits: 2 }) + " billones"
  if (a >= 1e9) return sign + (a / 1e9).toLocaleString("es-MX", { maximumFractionDigits: 2 }) + " mil millones"
  if (a >= 1e6) return sign + (a / 1e6).toLocaleString("es-MX", { maximumFractionDigits: 2 }) + " millones"
  return sign + a.toLocaleString("es-MX", { maximumFractionDigits: a >= 1000 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3 })
}
export const fmtPct = (x: number | null, digits = 1) => x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? MINUS : "") + Math.abs(x * 100).toLocaleString("es-MX", { maximumFractionDigits: digits }) + "%"
export const fmtSigned = (v: number, unit?: string) => (v > 0 ? "+" : "") + fmtNum(v, unit)
/** Difference between two percentages in percentage points. */
export const fmtPts = (v: number) => (v > 0 ? "+" : v < 0 ? MINUS : "") + Math.abs(v).toLocaleString("es-MX", { maximumFractionDigits: 1 }) + " pts."

export const isPctUnit = (u?: string) => !!u && /%|percent|porcentaje/i.test(u)

/** A change is read in points when the unit is already a percentage (GDP growth 3% → 1% is −2 pts, not −67%). */
export function changeText(s: SeriesStats, unit?: string) {
  return isPctUnit(unit) ? fmtPts(s.change) : `${fmtSigned(s.change, unit)} (${fmtPct(s.changePct)})`
}

/** One or two sentences a reader can quote: where it started, where it is, how fast, and how steady. */
export function describeSeries(label: string, s: SeriesStats, unit?: string) {
  const parts = [`${label} pasó de ${fmtNum(s.first.v, unit)} en ${s.first.col} a ${fmtNum(s.last.v, unit)} en ${s.last.col}: ${changeText(s, unit)}`]
  if (s.cagr != null && !isPctUnit(unit)) parts[0] += `, ${fmtPct(s.cagr, 2)} por año en promedio`
  if (!parts[0].endsWith(".")) parts[0] += "."
  if (s.max.col !== s.last.col && s.max.col !== s.first.col) parts.push(`Su máximo fue ${fmtNum(s.max.v, unit)} en ${s.max.col}.`)
  if (s.lastStep) parts.push(`En el último dato (${s.last.col}) ${s.lastStep.delta >= 0 ? "subió" : "bajó"} ${isPctUnit(unit) ? fmtPts(Math.abs(s.lastStep.delta)).replace(/^[+−]/, "") : `${fmtNum(Math.abs(s.lastStep.delta), unit)} (${fmtPct(s.lastStep.pct).replace(/^[+−]/, "")})`} frente a ${s.lastStep.from}.`)
  if (s.r2 != null && s.n >= 5) parts.push(s.r2 > 0.9 ? "La tendencia es muy estable (casi una línea recta)." : s.r2 < 0.3 ? "No sigue una tendencia clara: sube y baja." : "Tiene tendencia, con altibajos.")
  return parts.join(" ")
}

