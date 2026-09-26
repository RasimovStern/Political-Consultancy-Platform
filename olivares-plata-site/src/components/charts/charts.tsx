import { useId, useState, type ReactNode } from "react"
import { AlertTriangle, Table2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { pct, signed } from "@/lib/format"
import { PARTIES, type Block, type Row } from "@/content/types"
import { LineChart, ValueBars } from "@/components/charts/data-charts"

/* ------------------------------------------------------------------ *
 * Chart grammar (after DW's election graphics):
 * question as title · "en %" · bars in party colour with the value on
 * top in ink · names under the baseline · source line · table view.
 * Party colours carry identity only; every mark is also labelled in text.
 * ------------------------------------------------------------------ */

const colorOf = (r: Row) => (r.party ? PARTIES[r.party].color : "var(--color-navy)")
const isNeutral = (r: Row) => !!(r.party && PARTIES[r.party].neutral) || /^(no sabe|ninguno|otro|nulo|ns\/nc|nc\b)/i.test(r.label)

export function Frame({ id, question, source, table, children, note, unit = "en %", pending }: {
  id: string; question: string; source: string; table: { head: string[]; rows: (string | number)[][] }
  children: ReactNode; note?: ReactNode; unit?: string | null; pending?: boolean
}) {
  const [showTable, setShowTable] = useState(false)
  return (
    <figure id={id} className="m-0 grid scroll-mt-24 gap-5 rounded-2xl border border-line bg-surface p-5 md:p-7">
      <figcaption className="grid gap-1">
        <h3 className="m-0 max-w-[52ch] text-balance text-lg font-semibold leading-snug md:text-xl">{question}</h3>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {unit && <span className="font-mono text-xs text-ink-soft">{unit}</span>}
          {pending && <span className="border border-signal/60 bg-signal/10 px-1.5 py-px font-mono text-[11px] text-[#8A3A12]">texto de la pregunta pendiente</span>}
        </span>
      </figcaption>
      {note}
      {showTable ? <DataTable {...table} /> : children}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-soft">
        <span>Fuente: {source}</span>
        <button type="button" onClick={() => setShowTable(s => !s)} aria-pressed={showTable}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-line-strong bg-transparent px-3 py-1.5 font-medium text-ink">
          <Table2 size={13} /> {showTable ? "Ver gráfica" : "Ver tabla"}
        </button>
      </div>
    </figure>
  )
}

function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead><tr>{head.map((h, i) => <th key={h} className={cn("border-b border-line-strong py-2 pr-4 font-semibold", i ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => <td key={j} className={cn("border-b border-line py-2 pr-4", j ? "text-right font-mono tabular-nums" : "")}>{c}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  )
}

/** Hover/focus tooltip wrapper. The hit area is the whole column/row, larger than the mark. */
function Tip({ text, children, className }: { text: string; children: ReactNode; className?: string }) {
  const tid = useId()
  return (
    <div className={cn("group relative outline-none", className)} tabIndex={0} aria-describedby={tid}>
      {children}
      <span id={tid} role="tooltip"
        className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-[110%] whitespace-nowrap rounded-md bg-night px-2.5 py-1.5 text-xs font-medium text-cream opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100">
        {text}
      </span>
    </div>
  )
}

/* ---------- Vertical party bars (DW) ---------- */
function Columns({ rows, max, height = 200, sub }: { rows: Row[]; max: number; height?: number; sub?: (r: Row) => string | undefined }) {
  return (
    <div className="grid items-end gap-[2px]" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0,1fr))` }}>
      {rows.map(r => (
        <Tip key={r.label} text={`${r.label}${sub?.(r) ? ` (${sub(r)})` : ""}: ${pct(r.value)}`} className="flex flex-col items-center">
          <span className="mb-1 font-mono text-sm font-semibold tabular-nums">{Math.round(r.value)}</span>
          <div className="flex w-full items-end" style={{ height }}>
            <div className="mx-auto w-[78%] max-w-14 origin-bottom rounded-t-[2px] animate-[rise_.7s_cubic-bezier(.2,.7,.2,1)_both]"
                 style={{ height: `${(r.value / max) * 100}%`, background: colorOf(r), minHeight: 2 }} />
          </div>
        </Tip>
      ))}
      {/* baseline + labels */}
      <div className="col-span-full h-px bg-line-strong" />
      {rows.map(r => (
        <div key={r.label + "l"} className="grid justify-items-center gap-0.5 pt-1.5 text-center leading-tight">
          <span className={cn("px-0.5 text-[11px] font-medium text-balance sm:text-[13px]", isNeutral(r) && "text-ink-soft")}>{r.label}</span>
          {sub?.(r) && <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-soft">
            <i className="inline-block size-2 rounded-xs" style={{ background: colorOf(r) }} />{sub(r)}</span>}
        </div>
      ))}
    </div>
  )
}

function PartyBars({ b, source }: { b: Extract<Block, { kind: "party-bars" }>; source: string }) {
  const max = Math.max(...b.rows.map(r => r.value))
  return (
    <Frame id={b.id} question={b.question} source={source}
      table={{ head: ["Partido", "%"], rows: b.rows.map(r => [r.party ? PARTIES[r.party].name : r.label, r.value]) }}>
      <Columns rows={b.rows} max={max} height={220} />
    </Frame>
  )
}

function Careos({ b, source }: { b: Extract<Block, { kind: "careos" }>; source: string }) {
  const max = Math.max(...b.panels.flatMap(p => p.rows.map(r => r.value)))  // one shared scale across careos
  return (
    <Frame id={b.id} question={b.question} source={source}
      table={{ head: ["Opción", ...b.panels.map(p => p.title)],
        rows: b.panels[0].rows.map((r0, i) => {
          const names = [...new Set(b.panels.map(p => p.rows[i].label))].join(" / ")
          const party = r0.party && !PARTIES[r0.party].neutral ? ` (${PARTIES[r0.party].short})` : ""
          return [names + party, ...b.panels.map(p => p.rows[i].value)]
        }) }}>
      <div className="grid gap-8 lg:grid-cols-3 lg:gap-6">
        {b.panels.map(p => {
          const lead = Math.max(...p.rows.filter(r => !isNeutral(r)).map(r => r.value))
          const leaders = p.rows.filter(r => r.value === lead && !isNeutral(r))
          return (
            <div key={p.title} className="grid content-start gap-3">
              <div className="flex items-baseline justify-between gap-2 border-b border-line pb-2">
                <span className="text-sm font-semibold">{p.title}</span>
                <span className="text-xs text-ink-soft">{leaders.length > 1 ? "Empate en primer lugar" : `Encabeza ${leaders[0].label.split(" ").slice(-2).join(" ")}`}</span>
              </div>
              <ul className="m-0 grid list-none gap-2.5 p-0">
                {p.rows.map(r => (
                  <li key={r.label}>
                    <Tip text={`${r.label}${r.party && !PARTIES[r.party].neutral ? ` (${PARTIES[r.party].short})` : ""}: ${pct(r.value)}`} className="grid gap-1">
                      <span className="flex items-baseline justify-between gap-2 text-sm">
                        <span className={cn("min-w-0", isNeutral(r) ? "text-ink-soft" : "font-medium")}>
                          {r.label}{r.party && !PARTIES[r.party].neutral && <span className="ml-1.5 font-mono text-[11px] text-ink-soft">{PARTIES[r.party].short}</span>}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">{Math.round(r.value)}</span>
                      </span>
                      <span className="block h-3">
                        <span className="block h-full origin-left rounded-r-[2px] animate-[grow_.7s_cubic-bezier(.2,.7,.2,1)_both]"
                              style={{ width: `${(r.value / max) * 100}%`, background: colorOf(r), minWidth: 2 }} />
                      </span>
                    </Tip>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </Frame>
  )
}

/* ---------- Horizontal bars ---------- */
function HBars({ rows, max, color }: { rows: Row[]; max: number; color?: (r: Row, i: number) => string }) {
  return (
    <ul className="m-0 grid list-none gap-[6px] p-0">
      {rows.map((r, i) => (
        <li key={r.label}>
          <Tip text={`${r.label}: ${pct(r.value)}`} className="grid grid-cols-[minmax(6.5rem,38%)_1fr_3ch] items-center gap-3">
            <span className={cn("text-right text-sm leading-tight", isNeutral(r) ? "text-ink-soft" : "font-medium")}>{r.label}</span>
            <span className="block h-5">
              <span className="block h-full origin-left rounded-r-[2px] animate-[grow_.7s_cubic-bezier(.2,.7,.2,1)_both]"
                    style={{ width: `${(r.value / max) * 100}%`, background: color ? color(r, i) : colorOf(r), minWidth: 2 }} />
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums">{Math.round(r.value)}</span>
          </Tip>
        </li>
      ))}
    </ul>
  )
}

function PartyHBars({ b, source }: { b: Extract<Block, { kind: "party-hbars" }>; source: string }) {
  const max = Math.max(...b.rows.map(r => r.value))
  return (
    <Frame id={b.id} question={b.question} source={source}
      table={{ head: ["Partido", "%"], rows: b.rows.map(r => [r.party ? PARTIES[r.party].name : r.label, r.value]) }}>
      <HBars rows={b.rows} max={max} />
    </Frame>
  )
}

function Rank({ b, source }: { b: Extract<Block, { kind: "rank" }>; source: string }) {
  const max = Math.max(...b.panels.flatMap(p => p.rows.map(r => r.value)))
  return (
    <Frame id={b.id} question={b.question} source={source}
      table={{ head: ["Persona", ...b.panels.map(p => `${p.title}${p.base ? ` (${p.base})` : ""}`)],
        rows: b.panels[0].rows.map((r, i) => [r.label, ...b.panels.map(p => p.rows[i].value)]) }}>
      <div className="grid gap-8 md:grid-cols-2">
        {b.panels.map(p => {
          const lead = Math.max(...p.rows.filter(r => !isNeutral(r)).map(r => r.value))
          return (
            <div key={p.title} className="grid gap-3">
              <div className="flex items-baseline gap-2"><span className="text-sm font-semibold">{p.title}</span>
                {p.base && <span className="font-mono text-xs text-ink-soft">{p.base}</span>}</div>
              <HBars rows={p.rows} max={max}
                color={r => isNeutral(r) ? "var(--color-nosabe)" : r.value === lead ? "var(--color-gold)" : "var(--color-navy)"} />
            </div>
          )
        })}
      </div>
    </Frame>
  )
}

/* ---------- Diverging opinion balance ---------- */
function Balance({ b, source }: { b: Extract<Block, { kind: "balance" }>; source: string }) {
  const rows = [...b.rows].map(r => ({ ...r, bal: Math.round((r.pos - r.neg) * 10) / 10 })).sort((a, c) => c.bal - a.bal)
  const P = b.posLabel ?? "Positiva", N = b.negLabel ?? "Negativa"
  const max = Math.max(...rows.flatMap(r => [r.pos, r.neg]))
  return (
    <Frame id={b.id} question={b.question} source={source}
      table={{ head: ["Persona", P, N, "Ns/Nc", "Balance"], rows: rows.map(r => [r.name, r.pos, r.neg, r.nsnc, signed(r.bal)]) }}>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-4 text-xs text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-signal" />{N}</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-navy" />{P}</span>
          <span>Ns/Nc y balance (positiva − negativa) a la derecha</span>
        </div>
        <ul className="m-0 grid list-none gap-3 p-0 md:gap-[6px]">
          <li className="grid grid-cols-[1fr_1fr_5ch_8ch] items-end gap-x-2 font-mono text-[11px] uppercase tracking-wider text-ink-soft md:grid-cols-[minmax(120px,28%)_1fr_1fr_5ch_8ch]">
            <span className="hidden md:block" /><span className="text-right">{N}</span><span>{P}</span><span className="text-right">Ns/Nc</span><span className="text-right">Balance</span>
          </li>
          {rows.map(r => (
            <li key={r.name}>
              <Tip text={`${r.name}: ${P.toLowerCase()} ${r.pos}%, ${N.toLowerCase()} ${r.neg}%, Ns/Nc ${r.nsnc}%`}
                className="grid grid-cols-[1fr_1fr_5ch_8ch] items-center gap-x-2 gap-y-1 md:grid-cols-[minmax(120px,28%)_1fr_1fr_5ch_8ch]">
                <span className="col-span-full text-sm font-medium md:col-span-1 md:text-right">{r.name}</span>
                <span className="flex h-5 justify-end">
                  <span className="flex h-full origin-right items-center justify-start rounded-l-[2px] bg-signal pl-1.5 font-mono text-[11px] font-semibold text-night animate-[grow_.7s_both]"
                        style={{ width: `${(r.neg / max) * 100}%` }}>{r.neg >= 6 ? Math.round(r.neg) : ""}</span>
                </span>
                <span className="flex h-5">
                  <span className="flex h-full origin-left items-center justify-end rounded-r-[2px] bg-navy pr-1.5 font-mono text-[11px] font-semibold text-white animate-[grow_.7s_both]"
                        style={{ width: `${(r.pos / max) * 100}%` }}>{r.pos >= 6 ? Math.round(r.pos) : ""}</span>
                </span>
                <span className="text-right font-mono text-sm tabular-nums text-ink-soft">{Math.round(r.nsnc)}</span>
                <span className={cn("text-right font-mono text-sm font-semibold tabular-nums", r.bal < 0 && "text-[#A2461A]")}>{signed(Math.round(r.bal))}</span>
              </Tip>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  )
}

/* ---------- 100% split bar ---------- */
// Three distinct answers never share a colour: navy, gold, sky. No sabe / No contesta is grey.
const TONE = { a: "var(--color-navy)", b: "var(--color-gold)", c: "var(--color-sky)", neutral: "var(--color-nosabe)" } as const
const TONE_TEXT = { a: "text-white", b: "text-night", c: "text-night", neutral: "text-night" } as const

function Split({ b, source }: { b: Extract<Block, { kind: "split" }>; source: string }) {
  const total = b.rows.reduce((s, r) => s + r.value, 0)
  const flagged = !!b.flag
  return (
    <Frame id={b.id} question={b.question} source={source} pending={b.pending}
      table={{ head: ["Respuesta", "%"], rows: b.rows.map(r => [r.label, r.value]) }}
      note={flagged ? (
        <p className="m-0 flex gap-2.5 rounded-xl border border-signal/50 bg-signal/10 p-3.5 text-sm">
          <AlertTriangle size={16} className="mt-0.5 flex-none text-[#A2461A]" /><span><b>Cifra por confirmar.</b> {b.flag}</span>
        </p>) : undefined}>
      {flagged ? (
        <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0 text-sm text-ink-soft">
          {b.rows.map(r => <li key={r.label}>{r.label}: <span className="font-mono">{r.value}</span> (impreso)</li>)}
        </ul>
      ) : (
        <div className="grid gap-2">
          <div className="flex h-9 gap-[2px] overflow-hidden rounded-[2px]">
            {b.rows.map(r => (
              <Tip key={r.label} text={`${r.label}: ${pct(r.value)}`} className="h-full" >
                <div className={cn("flex h-full items-center px-2 font-mono text-sm font-semibold", TONE_TEXT[r.tone])}
                     style={{ background: TONE[r.tone], width: "100%" }}>{r.value >= 8 ? Math.round(r.value) : ""}</div>
              </Tip>
            )).map((el, i) => <div key={i} className="h-full" style={{ width: `${(b.rows[i].value / total) * 100}%` }}>{el}</div>)}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {b.rows.map(r => (
              <span key={r.label} className="inline-flex items-center gap-1.5">
                <i className="inline-block size-2.5 rounded-sm" style={{ background: TONE[r.tone] }} />
                {r.label} <b className="font-mono tabular-nums">{Math.round(r.value)}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </Frame>
  )
}

/* ---------- Distribution (interpreted microdata) ----------
 * order "value": a ranking, the leader in gold (e.g. the main problem).
 * order "code": questionnaire order (a scale, or answers without labels), all navy: nobody "wins".
 * No sabe / No contesta is always grey and last. Whole numbers, as the Mexican press prints them. */
function Dist({ b, source }: { b: Extract<Block, { kind: "dist" }>; source: string }) {
  const max = Math.max(1, ...b.rows.map(r => r.value))
  const lead = b.order === "value" ? Math.max(...b.rows.filter(r => !r.missing).map(r => r.value)) : NaN
  return (
    <Frame id={b.id} question={b.question} source={source} pending={b.pending}
      table={{ head: ["Respuesta", "%"], rows: b.rows.map(r => [r.label, r.value]) }}>
      <div className="grid gap-5">
        <ul className="m-0 grid list-none gap-[6px] p-0">
          {b.rows.map(r => (
            <li key={r.label}>
              <Tip text={`${r.label}: ${pct(r.value)}`} className="grid grid-cols-[minmax(6.5rem,38%)_1fr_3ch] items-center gap-3">
                <span className={cn("text-right text-sm leading-tight", r.missing ? "text-ink-soft" : "font-medium")}>{r.label}</span>
                <span className="block h-5">
                  <span className="block h-full origin-left rounded-r-[2px] animate-[grow_.7s_cubic-bezier(.2,.7,.2,1)_both]"
                        style={{ width: `${(r.value / max) * 100}%`, minWidth: 2,
                          background: r.missing ? "var(--color-nosabe)" : r.value === lead ? "var(--color-gold)" : "var(--color-navy)" }} />
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums">{Math.round(r.value)}</span>
              </Tip>
            </li>
          ))}
        </ul>
        {b.quotes && b.quotes.length > 0 && (
          <div className="grid gap-2 border-t border-line pt-4">
            <span className="font-mono text-[11px] uppercase tracking-[.14em] text-ink-soft">En palabras de los entrevistados</span>
            <ul className="m-0 grid list-none gap-1.5 p-0 text-[15px] sm:grid-cols-2 sm:gap-x-6">
              {b.quotes.map(q => <li key={q} className="border-l-2 border-gold pl-3 italic text-ink">«{q}»</li>)}
            </ul>
          </div>
        )}
      </div>
    </Frame>
  )
}

/* ---------- Battery: one 100% row per item, shared legend ---------- */
// Answer codes run in order, so a single-hue ramp (dark → light) reads as a scale; No sabe is grey.
const RAMP = ["#1F2870", "#2E3A9C", "#5C6BC0", "#8EA0DC", "#B9C6EC", "#DCE3F6"]
const rampIdx = (i: number, n: number) => (n <= 1 ? 1 : Math.round((i * (RAMP.length - 1)) / Math.max(1, n - 1)))
const ramp = (i: number, n: number) => RAMP[rampIdx(i, n)]
function Stack({ b, source }: { b: Extract<Block, { kind: "stack" }>; source: string }) {
  const regular = b.legend.filter(l => !l.missing).length
  const color = (i: number) => (b.legend[i].missing ? "var(--color-nosabe)" : ramp(i, regular))
  const dark = (i: number) => !b.legend[i].missing && rampIdx(i, regular) <= 2   // white text only where it passes 4.5:1
  return (
    <Frame id={b.id} question={b.question} source={source} pending={b.pending}
      table={{ head: ["Reactivo", ...b.legend.map(l => l.label)], rows: b.rows.map(r => [r.label, ...r.values]) }}>
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {b.legend.map((l, i) => (
            <span key={l.label} className={cn("inline-flex items-center gap-1.5", l.missing && "text-ink-soft")}>
              <i className="inline-block size-2.5 rounded-xs" style={{ background: color(i) }} />{l.label}
            </span>))}
        </div>
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {b.rows.map(r => {
            const total = r.values.reduce((s, v) => s + v, 0) || 1
            return (
              <li key={r.label} className="grid gap-1 md:grid-cols-[minmax(7rem,30%)_1fr] md:items-center md:gap-3">
                <span className="text-sm font-medium leading-tight md:text-right">{r.label}</span>
                <div className="flex h-7 gap-[2px] overflow-hidden rounded-[2px]">
                  {r.values.map((v, i) => v > 0 && (
                    <div key={i} style={{ width: `${(v / total) * 100}%` }} className="h-full">
                      <Tip text={`${r.label} · ${b.legend[i].label}: ${pct(v)}`} className="h-full">
                        <div className={cn("flex h-full items-center px-1.5 font-mono text-xs font-semibold", dark(i) ? "text-white" : "text-night")}
                             style={{ background: color(i) }}>{v >= 9 ? Math.round(v) : ""}</div>
                      </Tip>
                    </div>))}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </Frame>
  )
}

/* ---------- Sample profile: small panels, quiet colours (it describes who answered, not a result) ---------- */
function Profile({ b, source }: { b: Extract<Block, { kind: "profile" }>; source: string }) {
  return (
    <Frame id={b.id} question={b.question} source={source}
      table={{ head: ["Variable", "Categoría", "%"], rows: b.panels.flatMap(p => p.rows.map(r => [p.title, r.label, r.value])) }}>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {b.panels.map(p => {
          const max = Math.max(1, ...p.rows.map(r => r.value))
          return (
            <div key={p.title} className="grid content-start gap-2">
              <div className="flex items-baseline justify-between gap-2 border-b border-line pb-1.5">
                <span className="text-sm font-semibold">{p.title}</span>
                {p.note && <span className="font-mono text-[11px] text-ink-soft">{p.note}</span>}
              </div>
              <ul className="m-0 grid list-none gap-1 p-0">
                {p.rows.map(r => (
                  <li key={r.label} className="grid grid-cols-[minmax(0,48%)_1fr_3ch] items-center gap-2 text-[13px]">
                    <span className={cn("leading-tight", r.missing && "text-ink-soft")}>{r.label}</span>
                    <span className="block h-2.5"><span className="block h-full rounded-r-[2px]"
                      style={{ width: `${(r.value / max) * 100}%`, minWidth: 2, background: r.missing ? "var(--color-nosabe)" : "var(--color-ink-soft)" }} /></span>
                    <span className="text-right font-mono tabular-nums">{Math.round(r.value)}</span>
                  </li>))}
              </ul>
            </div>
          )
        })}
      </div>
    </Frame>
  )
}

export function ChartBlock({ block, source }: { block: Block; source: string }) {
  switch (block.kind) {
    case "line": return <LineChart b={block} source={block.source ?? source} />
    case "values": return <ValueBars b={block} source={block.source ?? source} />
    case "party-bars": return <PartyBars b={block} source={source} />
    case "careos": return <Careos b={block} source={source} />
    case "party-hbars": return <PartyHBars b={block} source={source} />
    case "rank": return <Rank b={block} source={source} />
    case "balance": return <Balance b={block} source={source} />
    case "split": return <Split b={block} source={source} />
    case "dist": return <Dist b={block} source={source} />
    case "stack": return <Stack b={block} source={source} />
    case "profile": return <Profile b={block} source={source} />
  }
}
