import { useState, type FormEvent } from "react"
import { BookOpen, Search } from "lucide-react"
import { WikiCard } from "@/components/wiki-card"
import { partyInfo, placeInfo, searchWikidata, wikiInfo } from "@/lib/wikipedia"

/** Admin tool: look up any municipality, state, party or topic on Wikipedia/Wikidata. */
export function WikiLookup() {
  const [q, setQ] = useState("")
  const [kind, setKind] = useState<"place" | "party" | "any">("place")
  const [country, setCountry] = useState("MX")
  const [query, setQuery] = useState<{ q: string; kind: string; country: string } | null>(null)
  const submit = (e: FormEvent) => { e.preventDefault(); if (q.trim()) setQuery({ q: q.trim(), kind, country }) }
  const sel = "rounded-xs border border-line-strong bg-surface px-2 py-2 text-sm text-ink"
  return (
    <section id="wikipedia" className="grid scroll-mt-28 gap-4 border border-line bg-surface p-6" aria-label="Consultar Wikipedia">
      <div className="grid gap-1">
        <h2 className="m-0 inline-flex items-center gap-2 text-lg font-semibold"><BookOpen size={18} />Consultar Wikipedia</h2>
        <p className="m-0 text-sm text-ink-soft">Población, superficie y gobierno de municipios y estados; fundación, ideología y dirigencia de partidos. Datos de Wikidata y resumen de Wikipedia, con su fuente.</p>
      </div>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs font-semibold text-ink-soft">Buscar
          <span className="flex items-center gap-1.5 rounded-xs border border-line-strong bg-surface px-2.5">
            <Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Ej. Hermosillo, Morena, Stuttgart" className="w-64 border-0 bg-transparent py-2 text-sm font-normal text-ink outline-none" />
          </span></label>
        <label className="grid gap-1 text-xs font-semibold text-ink-soft">Tipo
          <select value={kind} onChange={e => setKind(e.target.value as typeof kind)} className={sel}>
            <option value="place">Municipio / estado / país</option><option value="party">Partido político</option><option value="any">Cualquier tema</option></select></label>
        {kind !== "any" && (
          <label className="grid gap-1 text-xs font-semibold text-ink-soft">País
            <select value={country} onChange={e => setCountry(e.target.value)} className={sel}>
              {[["MX", "México"], ["DE", "Alemania"], ["ES", "España"], ["US", "Estados Unidos"], ["AR", "Argentina"], ["CO", "Colombia"], ["CL", "Chile"], ["BR", "Brasil"], ["", "Cualquiera"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></label>)}
        <button type="submit" className="cursor-pointer rounded-xs border-0 bg-navy px-4 py-2.5 text-sm font-semibold text-white">Consultar</button>
      </form>
      {query && (
        <WikiCard key={JSON.stringify(query)} id={JSON.stringify(query)} showEmpty className="max-w-2xl"
          load={() => query.kind === "place" ? placeInfo(query.q, { country: query.country || undefined })
            : query.kind === "party" ? partyInfo(query.q, { country: query.country || undefined })
            : searchWikidata(query.q).then(r => (r[0] ? wikiInfo(r[0].id) : null))} />)}
    </section>
  )
}
