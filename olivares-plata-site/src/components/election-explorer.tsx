import { useEffect, useMemo, useRef, useState } from "react"
import { BarChart3, Check, ChevronDown, Copy, Globe2, LineChart as LineIcon, ListOrdered, Search, Sigma } from "lucide-react"
import type { Block } from "@/content/types"
import { ChartBlock } from "@/components/charts/charts"
import { CHARTABLE, ROLE_LABEL, cellText, labelOf, numOf, pctOf, yearOf, type Column, type Role, type Schema } from "@/lib/dataset-schema"
import { lookupPartyOnWikidata, type Party } from "@/content/parties"
import { cn } from "@/lib/utils"
import { WikiCard } from "@/components/wiki-card"
import { partyInfo, placeInfo } from "@/lib/wikipedia"

type View = "resultado" | "evolucion" | "ranking" | "total"
const OTHER_COLOR = "#9AA0A6"

/**
 * Explorer for election results files (one row per unit, or per unit and election).
 * Uses the column roles from `understand()`: party shares get party colours, flags and
 * codes are never charted, voter counts are used as weights and filters.
 */
export function ElectionExplorer({ schema, fileName }: { schema: Schema; fileName: string }) {
  const [overrides, setOverrides] = useState<Record<number, { role: Role; party?: Party }>>({})
  const cols: Column[] = useMemo(() => schema.columns.map(c => (overrides[c.index] ? { ...c, ...overrides[c.index] } : c)), [schema, overrides])
  const rows = schema.rows
  const by = (role: Role) => cols.find(c => c.role === role)
  // Parties given as shares (0–1 or %) or as vote counts; counts are converted to % of valid votes.
  const shareCols = cols.filter(c => c.role === "party-share" || c.role === "party-votes")
  // "Otros": the generic other-parties column. Null/spoilt ballots are never shown as a party.
  const otherCol = cols.find(c => c.role === "other-share" && c.party?.id === "x-other")
  const seatCol = (p?: Party) => cols.find(c => c.role === "party-seats" && c.party?.id === p?.id)
  const eligible = by("eligible"), valid = by("valid"), voters = by("voters"), turnout = by("turnout")
  const countsMode = shareCols.some(c => c.role === "party-votes")
  /** Share of a party (0–100) in a row, whatever the file's format. */
  const shareOf = (c: Column, r: (typeof rows)[number]): number | null => {
    if (c.role !== "party-votes" && !(countsMode && c.role === "other-share")) return pctOf(c, r[c.index])
    const v = numOf(r[c.index]); if (v == null) return null
    const denom = valid ? numOf(r[valid.index]) : [...shareCols, ...(otherCol ? [otherCol] : [])].reduce((s, x) => s + (numOf(r[x.index]) ?? 0), 0)
    return denom ? (v / denom) * 100 : null
  }
  const groupCol = schema.group, catCol = schema.category

  /* ---- filters ---- */
  const categories = useMemo(() => {
    if (catCol == null) return []
    const m = new Map<string, number>(); rows.forEach(r => { const k = cellText(r[catCol]); m.set(k, (m.get(k) ?? 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [rows, catCol])
  const [cat, setCat] = useState(categories[0]?.[0] ?? "")
  const inCat = useMemo(() => (catCol == null ? rows : rows.filter(r => cellText(r[catCol]) === cat)), [rows, catCol, cat])

  const size = (r: (typeof rows)[number]) => numOf(r[eligible?.index ?? valid?.index ?? voters?.index ?? -1]) ?? 0
  const defaultEntity = useMemo(() => {
    let best = inCat[0]; inCat.forEach(r => { if (size(r) > size(best)) best = r }); return best ? labelOf(schema, best) : ""
  }, [inCat]) // eslint-disable-line react-hooks/exhaustive-deps
  const [entity, setEntity] = useState(defaultEntity)
  const [q, setQ] = useState("")
  const entityRows = useMemo(() => inCat.filter(r => labelOf(schema, r) === entity)
    .sort((a, b) => cellText(a[schema.date ?? schema.time ?? 0]).localeCompare(cellText(b[schema.date ?? schema.time ?? 0]))), [inCat, entity, schema])
  const [pick, setPick] = useState<number | null>(null)            // index in entityRows; null = latest
  const current = entityRows[pick ?? entityRows.length - 1]
  const matches = useMemo(() => {
    if (!q.trim()) return []
    const t = q.trim().toLowerCase(); const seen = new Set<string>(); const out: { label: string; group: string }[] = []
    for (const r of inCat) { const l = labelOf(schema, r); if (!seen.has(l) && l.toLowerCase().includes(t)) { seen.add(l); out.push({ label: l, group: groupCol != null ? cellText(r[groupCol]) : "" }); if (out.length >= 8) break } }
    return out
  }, [q, inCat, schema, groupCol])

  const years = useMemo(() => [...new Set(inCat.map(r => yearOf(schema, r)).filter((v): v is number => v != null))].sort((a, b) => a - b), [inCat, schema])
  const [year, setYear] = useState<number>(years[years.length - 1] ?? 0)
  const groups = useMemo(() => groupCol == null ? [] : [...new Set(inCat.filter(r => yearOf(schema, r) === year).map(r => cellText(r[groupCol])))].sort((a, b) => a.localeCompare(b, "es")), [inCat, groupCol, year, schema])
  const [group, setGroup] = useState("")
  const [rankParty, setRankParty] = useState(shareCols.find(c => c.party?.short === "AfD")?.index ?? shareCols[0]?.index ?? -1)
  const [minSize, setMinSize] = useState(eligible ? 5000 : 0)
  const [topN, setTopN] = useState(15)
  const [view, setView] = useState<View>("resultado")
  // Changing the election type: jump to that type's largest unit and latest year.
  const firstCat = useRef(true)
  useEffect(() => {
    if (firstCat.current) { firstCat.current = false; return }
    setEntity(defaultEntity); setYear(years[years.length - 1] ?? 0); setGroup(""); setPick(null)
  }, [cat]) // eslint-disable-line react-hooks/exhaustive-deps
  const [copied, setCopied] = useState(false)
  const [showCols, setShowCols] = useState(false)
  const [lookup, setLookup] = useState<Record<number, "busy" | "none" | "ok">>({})
  const [partyCard, setPartyCard] = useState<Party | null>(null)

  const elecLabel = (r: (typeof rows)[number]) => {
    const d = schema.date != null ? cellText(r[schema.date]) : ""
    return d ? new Date(d + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : String(yearOf(schema, r) ?? "")
  }
  const source = `${fileName}${cat ? ` · ${cat}` : ""}`

  /* ---- blocks ---- */
  const resultBlock = (): Block | null => {
    if (!current) return null
    const bars = shareCols.map(c => ({ label: c.party!.short, value: shareOf(c, current), color: c.party!.color }))
      .filter((b): b is { label: string; value: number; color: string } => b.value != null && b.value > 0).sort((a, b) => b.value - a.value)
    const other = otherCol ? shareOf(otherCol, current) : null
    if (other != null && other > 0) bars.push({ label: "Otros", value: other, color: OTHER_COLOR })
    const t = turnout ? pctOf(turnout, current[turnout.index]) : null
    return { kind: "values", id: "resultado", format: "pct", unit: "% de votos válidos",
      question: `${entity}: ${cat || "elección"} del ${elecLabel(current)}${t != null ? ` · participación ${t.toLocaleString("es-MX", { maximumFractionDigits: 1 })}%` : ""}`,
      rows: bars, source }
  }
  const seatsBlock = (): Block | null => {
    if (!current) return null
    const rowsS = shareCols.map(c => ({ label: c.party!.short, value: numOf(current[seatCol(c.party)?.index ?? -1]) ?? 0, color: c.party!.color })).filter(r => r.value > 0).sort((a, b) => b.value - a.value)
    return rowsS.length ? { kind: "values", id: "escanos", unit: "escaños", question: `Escaños: ${rowsS.reduce((s, r) => s + r.value, 0)} en total`, rows: rowsS, source } : null
  }
  const evolutionBlock = (): Block | null => {
    if (entityRows.length < 2) return null
    const top = [...shareCols].map(c => ({ c, peak: Math.max(0, ...entityRows.map(r => shareOf(c, r) ?? 0)) }))
      .filter(x => x.peak > 0).sort((a, b) => b.peak - a.peak).slice(0, 6).map(x => x.c)
    return { kind: "line", id: "evolucion", format: "pct", unit: "% de votos válidos", question: `${entity}: voto por partido, ${cat || "todas las elecciones"}`,
      x: entityRows.map(r => String(yearOf(schema, r) ?? elecLabel(r))),
      series: top.map(c => ({ label: c.party!.short, color: c.party!.color, values: entityRows.map(r => shareOf(c, r)) })), source }
  }
  const rankingBlock = (): Block | null => {
    const c = cols.find(x => x.index === rankParty); if (!c) return null
    const pool = inCat.filter(r => yearOf(schema, r) === year && (!group || (groupCol != null && cellText(r[groupCol]) === group)) && size(r) >= minSize)
    const list = pool.map(r => ({ label: labelOf(schema, r), value: shareOf(c, r), note: groupCol != null && !group ? cellText(r[groupCol]) : undefined, color: c.party?.color }))
      .filter((r): r is { label: string; value: number; note: string | undefined; color: string | undefined } => r.value != null).sort((a, b) => b.value - a.value).slice(0, topN)
    return { kind: "values", id: "ranking", format: "pct", unit: "% de votos válidos",
      question: `${c.party?.short ?? c.name}: los ${topN} ${schema.entity != null ? "municipios" : "resultados"} con más voto, ${year}${group ? ` · ${group}` : ""}${minSize ? ` · ≥ ${minSize.toLocaleString("es-MX")} electores` : ""}`,
      rows: list.map(r => ({ ...r, highlight: r.label === entity })), source }
  }
  const totalBlock = (): { block: Block; n: number; states: string[] } | null => {
    const pool = inCat.filter(r => yearOf(schema, r) === year && (!group || (groupCol != null && cellText(r[groupCol]) === group)))
    if (!pool.length) return null
    const w = (r: (typeof rows)[number]) => numOf(r[valid?.index ?? voters?.index ?? eligible?.index ?? -1]) ?? 1
    const agg = (c: Column) => { let s = 0, ws = 0; pool.forEach(r => { const v = shareOf(c, r); const wt = w(r); if (wt > 0) { ws += wt; s += (v ?? 0) * wt } }); return ws ? s / ws : 0 }
    const bars = shareCols.map(c => ({ label: c.party!.short, value: agg(c), color: c.party!.color })).filter(b => b.value > 0.05).sort((a, b) => b.value - a.value)
    if (otherCol) { const o = agg(otherCol); if (o > 0.05) bars.push({ label: "Otros", value: o, color: OTHER_COLOR }) }
    const states = groupCol != null ? [...new Set(pool.map(r => cellText(r[groupCol])))] : []
    return { n: pool.length, states, block: { kind: "values", id: "total", format: "pct", unit: "% de votos válidos (ponderado)",
      question: `${group || "Todas las regiones"}: ${cat || "elecciones"} de ${year}, suma de ${pool.length.toLocaleString("es-MX")} ${schema.entity != null ? "municipios" : "filas"}`, rows: bars, source } }
  }

  const total = view === "total" ? totalBlock() : null
  const main = view === "resultado" ? resultBlock() : view === "evolucion" ? evolutionBlock() : view === "ranking" ? rankingBlock() : total?.block ?? null
  const extra = view === "resultado" ? seatsBlock() : null
  const copy = async () => { try { await navigator.clipboard.writeText(JSON.stringify(main, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* blocked */ } }

  // Numeric 0–1 columns that the registry didn't recognise: candidates for a Wikidata lookup.
  const unknown = cols.filter(c => c.role === "measure" && c.fraction)
  const findOnWikidata = async (c: Column) => {
    setLookup(l => ({ ...l, [c.index]: "busy" }))
    const p = await lookupPartyOnWikidata(c.name, schema.country)
    setLookup(l => ({ ...l, [c.index]: p ? "ok" : "none" }))
    if (p) setOverrides(o => ({ ...o, [c.index]: { role: "party-share", party: p } }))
  }

  const tab = (v: View, label: string, Icon: typeof BarChart3, disabled = false) => (
    <button type="button" aria-pressed={view === v} disabled={disabled} onClick={() => setView(v)}
      className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-xs border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40",
        view === v ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}><Icon size={15} />{label}</button>)
  const sel = "rounded-xs border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink"

  return (
    <section className="grid gap-5 border border-line bg-surface p-6" aria-label="Resultados electorales">
      {/* What the file is */}
      <div className="grid gap-2">
        <span className="inline-flex items-center gap-2 text-lg font-semibold text-[#1B6B3A]"><Check size={20} />Archivo entendido: resultados electorales</span>
        <p className="m-0 max-w-[90ch] text-sm leading-relaxed">{schema.summary}</p>
        <div className="flex flex-wrap gap-1.5">
          {shareCols.map(c => (
            <button type="button" key={c.index} onClick={() => setPartyCard(p => (p?.id === c.party!.id ? null : c.party!))} aria-pressed={partyCard?.id === c.party!.id}
              title="Ver ficha de Wikipedia" className={cn("inline-flex cursor-pointer items-center gap-1.5 border bg-transparent px-2 py-1 text-xs text-ink", partyCard?.id === c.party!.id ? "border-ink" : "border-line hover:border-ink")}>
              <i className="inline-block size-2.5" style={{ background: c.party!.color, outline: c.party!.color === "#000000" ? "none" : undefined }} />
              <b>{c.party!.short}</b><span className="text-ink-soft">{c.party!.name !== c.party!.short ? c.party!.name : ""}</span>
              {c.party!.source === "wikidata" && <Globe2 size={11} className="text-navy" aria-label="De Wikidata" />}
            </button>))}
        </div>
        {partyCard && <WikiCard key={partyCard.id} id={partyCard.id} showEmpty className="max-w-xl"
          load={() => partyInfo(partyCard.name, { qid: partyCard.id.startsWith("wd-") ? partyCard.id.slice(3) : undefined, country: partyCard.country })} />}
        <button type="button" onClick={() => setShowCols(v => !v)} aria-expanded={showCols}
          className="inline-flex w-fit cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-sm font-medium text-navy">
          <ChevronDown size={15} className={cn("transition-transform", showCols && "rotate-180")} />Cómo se entendió cada columna ({cols.length})
        </button>
        {showCols && (
          <div className="overflow-x-auto border border-line">
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="bg-ground text-left"><th className="p-2">Columna</th><th className="p-2">Se usa como</th><th className="p-2">Por qué</th></tr></thead>
              <tbody>{cols.map(c => (
                <tr key={c.index} className={cn("border-t border-line", c.role === "flag" && "text-ink-soft")}>
                  <td className="p-2 font-mono">{c.name}</td>
                  <td className="p-2">
                    <select aria-label={`Rol de ${c.name}`} value={c.role} className={sel}
                      onChange={e => setOverrides(o => ({ ...o, [c.index]: { role: e.target.value as Role, party: c.party } }))}>
                      {(Object.keys(ROLE_LABEL) as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                    {c.party && <span className="ml-2 inline-flex items-center gap-1"><i className="inline-block size-2.5" style={{ background: c.party.color }} />{c.party.short}</span>}
                  </td>
                  <td className="p-2 text-ink-soft">{overrides[c.index] ? "cambiado a mano" : c.reason}{!CHARTABLE.includes(c.role) && c.role !== "flag" ? "" : ""}</td>
                </tr>))}</tbody>
            </table>
          </div>)}
        {unknown.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Columnas con proporciones (0–1) que no reconocí como partido:</span>
            {unknown.slice(0, 8).map(c => (
              <button key={c.index} type="button" onClick={() => findOnWikidata(c)} disabled={lookup[c.index] === "busy"}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-line-strong bg-transparent px-2 py-1 text-xs text-ink">
                <Globe2 size={12} />{c.name}{lookup[c.index] === "busy" ? " · buscando…" : lookup[c.index] === "none" ? " · no encontrado" : " · buscar en Wikidata"}
              </button>))}
          </div>)}
      </div>

      {/* Controls */}
      <div className="grid gap-4 border-y border-line py-4">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Vista">
          {tab("resultado", "Resultado", BarChart3)}
          {tab("evolucion", "Evolución", LineIcon, schema.kind !== "electoral-panel")}
          {tab("ranking", "Ranking", ListOrdered)}
          {tab("total", "Total", Sigma)}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {categories.length > 1 && (
            <label className="grid gap-1 text-xs font-semibold text-ink-soft">Tipo de elección
              <select value={cat} onChange={e => { setCat(e.target.value); setPick(null) }} className={sel}>
                {categories.map(([k, n]) => <option key={k} value={k}>{k} ({n.toLocaleString("es-MX")})</option>)}</select></label>)}
          {(view === "resultado" || view === "evolucion") && (<>
            <div className="relative grid gap-1 text-xs font-semibold text-ink-soft">{schema.entity != null ? "Municipio / unidad" : "Fila"}
              <label className="flex items-center gap-1.5 rounded-xs border border-line-strong bg-surface px-2.5">
                <Search size={14} />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder={entity} aria-label="Buscar municipio" className="w-56 border-0 bg-transparent py-1.5 text-sm font-normal text-ink outline-none" />
              </label>
              {matches.length > 0 && (
                <ul className="absolute left-0 top-full z-20 m-0 mt-1 grid w-72 list-none border border-line bg-surface p-1 shadow-lg">
                  {matches.map(m => <li key={m.label}><button type="button" onClick={() => { setEntity(m.label); setQ(""); setPick(null) }}
                    className="flex w-full cursor-pointer justify-between gap-2 border-0 bg-transparent px-2 py-1.5 text-left text-sm font-normal text-ink hover:bg-accent">
                    <span>{m.label}</span><span className="text-xs text-ink-soft">{m.group}</span></button></li>)}
                </ul>)}
            </div>
            {view === "resultado" && entityRows.length > 0 && (
              <label className="grid gap-1 text-xs font-semibold text-ink-soft">Elección
                <select value={pick ?? entityRows.length - 1} onChange={e => setPick(+e.target.value)} className={sel}>
                  {entityRows.map((r, i) => <option key={i} value={i}>{elecLabel(r)}</option>)}</select></label>)}
          </>)}
          {(view === "ranking" || view === "total") && (<>
            <label className="grid gap-1 text-xs font-semibold text-ink-soft">Año
              <select value={year} onChange={e => { setYear(+e.target.value); setGroup("") }} className={sel}>
                {years.map(y => <option key={y} value={y}>{y}</option>)}</select></label>
            {groups.length > 0 && (
              <label className="grid gap-1 text-xs font-semibold text-ink-soft">Región
                <select value={group} onChange={e => setGroup(e.target.value)} className={sel}>
                  <option value="">Todas ({groups.length})</option>{groups.map(g => <option key={g}>{g}</option>)}</select></label>)}
          </>)}
          {view === "ranking" && (<>
            <label className="grid gap-1 text-xs font-semibold text-ink-soft">Partido
              <select value={rankParty} onChange={e => setRankParty(+e.target.value)} className={sel}>
                {shareCols.map(c => <option key={c.index} value={c.index}>{c.party!.short}</option>)}</select></label>
            {eligible && (
              <label className="grid gap-1 text-xs font-semibold text-ink-soft">Tamaño mínimo
                <select value={minSize} onChange={e => setMinSize(+e.target.value)} className={sel}>
                  {[0, 1000, 5000, 20000, 100000].map(n => <option key={n} value={n}>{n ? `≥ ${n.toLocaleString("es-MX")} electores` : "Todos"}</option>)}</select></label>)}
            <label className="grid gap-1 text-xs font-semibold text-ink-soft">Mostrar
              <select value={topN} onChange={e => setTopN(+e.target.value)} className={sel}>{[10, 15, 20, 30].map(n => <option key={n}>{n}</option>)}</select></label>
          </>)}
        </div>
      </div>

      {main ? <ChartBlock block={main} source="" /> : <p className="m-0 text-sm text-ink-soft">No hay datos para esta combinación. Pruebe otro año, región o tipo de elección.</p>}
      {extra && <ChartBlock block={extra} source="" />}
      {(view === "resultado" || view === "evolucion") && entity && (
        <WikiCard key={entity} id={entity} compact={false} className="max-w-2xl"
          load={() => placeInfo(entity, { country: schema.country, ags: schema.code != null && current ? cellText(current[schema.code]) : undefined })} />)}
      {view === "total" && total && (
        <p className="m-0 text-[13px] text-ink-soft">
          Promedio ponderado por {valid ? "votos válidos" : voters ? "votantes" : "electores"} de {total.n.toLocaleString("es-MX")} {schema.entity != null ? "municipios" : "filas"}
          {total.states.length ? ` en ${total.states.length} ${total.states.length === 1 ? "región" : "regiones"} que votaron en ${year}` : ""}.
          {valid && " En sistemas con varios votos por elector (p. ej. elecciones municipales en Baden-Württemberg o Baviera) los votos válidos superan a los votantes; el reparto por partido sigue siendo comparable dentro de cada región."}
        </p>)}
      {main && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={copy} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink">
            {copied ? <><Check size={15} />Copiado</> : <><Copy size={15} />Copiar gráfica (JSON)</>}</button>
        </div>)}
    </section>
  )
}
