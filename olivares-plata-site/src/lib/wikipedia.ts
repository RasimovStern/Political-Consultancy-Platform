/**
 * Wikipedia + Wikidata client (runs in the visitor's browser; both APIs allow CORS).
 *  - Wikidata (CC0): structured facts, e.g. population P1082 (with date P585), area P2046,
 *    head of government P6, website P856, image P18, founded P571, ideology P1142,
 *    chairperson P488, logo P154, colour P465, German municipality key P439.
 *  - Wikipedia REST (CC BY-SA 4.0): summary text and thumbnail.
 * Results are cached in localStorage for 30 days. Every function returns null on failure
 * (offline, blocked by a sandbox, not found) so callers can simply hide their card.
 */

export type WikiFact = { label: string; value: string; note?: string }
export type WikiInfo = {
  qid: string; title: string; description?: string; extract?: string; url?: string; image?: string
  population?: { value: number; year?: string }; areaKm2?: number; facts: WikiFact[]
  kind: "place" | "party" | "other"; lang: string
}

const TTL = 30 * 24 * 3600 * 1000
const UA_PARAMS = "origin=*&format=json"
let fetcher: typeof fetch = (...a) => fetch(...a)
/** Tests inject recorded responses here. */
export const setFetcher = (f: typeof fetch) => { fetcher = f }

function cacheGet<T>(k: string): T | null {
  try { const v = JSON.parse(localStorage.getItem("op:wiki:" + k) ?? "null"); return v && Date.now() - v.t < TTL ? v.d : null } catch { return null }
}
function cacheSet(k: string, d: unknown) { try { localStorage.setItem("op:wiki:" + k, JSON.stringify({ t: Date.now(), d })) } catch { /* full or blocked */ } }

async function getJson(url: string, timeout = 9000): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeout)
  try { const r = await fetcher(url, { signal: ctrl.signal, headers: { Accept: "application/json" } }); return r.ok ? await r.json() : null }
  catch { return null } finally { clearTimeout(t) }
}

/* ---------------- Wikidata helpers ---------------- */

type Claim = { mainsnak: { datavalue?: { value: any } }; qualifiers?: Record<string, { datavalue?: { value: any } }[]>; rank?: string } // eslint-disable-line @typescript-eslint/no-explicit-any
type Entity = { id: string; labels?: Record<string, { value: string }>; descriptions?: Record<string, { value: string }>; claims?: Record<string, Claim[]>; sitelinks?: Record<string, { title: string }> }

const LANGS = ["es", "en", "de"]
const pickLang = (m?: Record<string, { value: string }>) => { if (!m) return undefined; for (const l of LANGS) if (m[l]) return m[l].value; return Object.values(m)[0]?.value }
const claims = (e: Entity, p: string) => (e.claims?.[p] ?? []).filter(c => c.rank !== "deprecated" && c.mainsnak.datavalue)
const itemIds = (e: Entity, p: string) => claims(e, p).map(c => c.mainsnak.datavalue!.value.id as string).filter(Boolean)
const firstString = (e: Entity, p: string) => claims(e, p)[0]?.mainsnak.datavalue!.value as string | undefined
const timeOf = (v: { time?: string } | undefined) => v?.time?.replace(/^\+/, "").slice(0, 10)

/** Latest value by the "point in time" qualifier (P585); preferred rank wins ties. */
function latestQuantity(e: Entity, p: string): { value: number; year?: string; unit?: string } | undefined {
  const list = claims(e, p).map(c => ({
    value: Number(c.mainsnak.datavalue!.value.amount), unit: String(c.mainsnak.datavalue!.value.unit ?? "").split("/").pop(),
    date: timeOf(c.qualifiers?.P585?.[0]?.datavalue?.value) ?? "", preferred: c.rank === "preferred",
  })).filter(x => isFinite(x.value))
  if (!list.length) return undefined
  list.sort((a, b) => (b.date.localeCompare(a.date)) || (Number(b.preferred) - Number(a.preferred)))
  const best = list[0]
  return { value: best.value, year: best.date.slice(0, 4) || undefined, unit: best.unit }
}

async function entities(ids: string[], props = "labels|descriptions|claims|sitelinks"): Promise<Record<string, Entity>> {
  if (!ids.length) return {}
  const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.slice(0, 50).join("|")}&props=${props}&languages=es|en|de&${UA_PARAMS}`)
  return j?.entities ?? {}
}
async function labels(ids: string[]) {
  const e = await entities(ids, "labels"); return Object.fromEntries(ids.map(id => [id, pickLang(e[id]?.labels) ?? id]))
}

/** Free-text search on Wikidata. `hint` (e.g. "Mexico", "partido") prefers matching descriptions. */
export async function searchWikidata(q: string, hint?: string): Promise<{ id: string; label: string; description?: string }[]> {
  const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=es&uselang=es&type=item&limit=10&${UA_PARAMS}`)
  const list: { id: string; label: string; description?: string }[] = (j?.search ?? []).map((s: { id: string; label: string; description?: string }) => ({ id: s.id, label: s.label, description: s.description }))
  if (!hint) return list
  const h = hint.toLowerCase()
  return [...list].sort((a, b) => Number((b.description ?? "").toLowerCase().includes(h)) - Number((a.description ?? "").toLowerCase().includes(h)))
}

/** Exact match on an identifier property, e.g. P439 (German municipality key) = "08111000". */
export async function findByProperty(prop: string, value: string): Promise<string | null> {
  const sparql = `SELECT ?i WHERE { ?i wdt:${prop} "${value.replace(/["\\\\]/g, "")}" } LIMIT 1`
  const j = await getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`)
  const uri: string | undefined = j?.results?.bindings?.[0]?.i?.value
  return uri ? uri.split("/").pop()! : null
}

/* ---------------- Wikipedia summary ---------------- */

export async function wikipediaSummary(title: string, lang = "es"): Promise<{ extract?: string; url?: string; image?: string; description?: string } | null> {
  const j = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`)
  if (!j || j.type === "disambiguation") return null
  return { extract: j.extract, url: j.content_urls?.desktop?.page, image: j.thumbnail?.source, description: j.description }
}

/* ---------------- High level ---------------- */

const PARTY_TYPES = new Set(["Q7278"])   // political party (subclass instances are caught by ideology/description below)
const PARTY_HINT = /(partido|party|partei|parti\b|coalici|alianza pol)/i
const PLACE_HINT = /(municipio|municipality|gemeinde|stadt|ciudad|city|town|estado|state|bundesland|country|país|village|pueblo|comuna|localidad|kommune|region)/i

export async function wikiInfo(qid: string): Promise<WikiInfo | null> {
  const cached = cacheGet<WikiInfo>(qid); if (cached) return cached
  const e = (await entities([qid]))[qid]; if (!e?.claims) return null
  const desc = pickLang(e.descriptions)
  const isParty = itemIds(e, "P31").some(id => PARTY_TYPES.has(id)) || (claims(e, "P1142").length > 0 && PARTY_HINT.test(desc ?? "")) || (PARTY_HINT.test(desc ?? "") && !claims(e, "P1082").length)
  const isPlace = !isParty && (claims(e, "P1082").length > 0 || PLACE_HINT.test(desc ?? ""))
  const lang = e.sitelinks?.eswiki ? "es" : e.sitelinks?.enwiki ? "en" : e.sitelinks?.dewiki ? "de" : "es"
  const title = e.sitelinks?.[`${lang}wiki`]?.title ?? pickLang(e.labels) ?? qid
  const summary = e.sitelinks?.[`${lang}wiki`] ? await wikipediaSummary(title, lang) : null

  const refIds = [...itemIds(e, "P6"), ...itemIds(e, "P131").slice(0, 1), ...itemIds(e, "P17").slice(0, 1), ...itemIds(e, "P1142").slice(0, 4), ...itemIds(e, "P488").slice(0, 1)]
  const L = await labels([...new Set(refIds)])
  const facts: WikiFact[] = []
  const pop = latestQuantity(e, "P1082")
  const area = latestQuantity(e, "P2046")
  const areaKm2 = area ? (area.unit === "Q712226" ? area.value : area.unit === "Q35852" ? area.value / 100 : area.unit === "Q25343" ? area.value / 1e6 : undefined) : undefined
  if (isPlace) {
    if (itemIds(e, "P131")[0]) facts.push({ label: "Ubicación", value: L[itemIds(e, "P131")[0]] })
    if (areaKm2) facts.push({ label: "Superficie", value: `${areaKm2.toLocaleString("es-MX", { maximumFractionDigits: 1 })} km²` })
    if (pop && areaKm2) facts.push({ label: "Densidad", value: `${Math.round(pop.value / areaKm2).toLocaleString("es-MX")} hab./km²` })
    const head = itemIds(e, "P6")[0]; if (head) facts.push({ label: "Gobierno", value: L[head] })
  }
  if (isParty) {
    const f = timeOf(claims(e, "P571")[0]?.mainsnak.datavalue?.value); if (f) facts.push({ label: "Fundación", value: f.slice(0, 4) })
    const ide = itemIds(e, "P1142").slice(0, 4).map(i => L[i]).filter(Boolean); if (ide.length) facts.push({ label: "Ideología", value: ide.join(", ") })
    const lead = itemIds(e, "P488")[0]; if (lead) facts.push({ label: "Dirigencia", value: L[lead] })
    const c = itemIds(e, "P17")[0]; if (c) facts.push({ label: "País", value: L[c] })
  }
  const web = firstString(e, "P856"); if (web) facts.push({ label: "Sitio web", value: web })

  const info: WikiInfo = {
    qid, title, description: summary?.description ?? desc, extract: summary?.extract, url: summary?.url ?? `https://www.wikidata.org/wiki/${qid}`,
    image: summary?.image, population: pop ? { value: pop.value, year: pop.year } : undefined, areaKm2, facts,
    kind: isParty ? "party" : isPlace ? "place" : "other", lang,
  }
  cacheSet(qid, info)
  return info
}

/** Municipality / state / country by name (and, for Germany, by official municipality key). */
export async function placeInfo(name: string, opts: { country?: string; ags?: string } = {}): Promise<WikiInfo | null> {
  const key = `place:${opts.ags ?? ""}:${name}:${opts.country ?? ""}`
  const hit = cacheGet<string>(key); if (hit) return wikiInfo(hit)
  let qid: string | null = null
  if (opts.ags && /^\d{7,8}$/.test(opts.ags)) qid = await findByProperty("P439", opts.ags.padStart(8, "0"))
  if (!qid) {
    const clean = name.replace(/,\s*(Stadt|Landeshau?ptstadt|St|M|Gemeinde|Markt)\.?$/i, "").trim()
    const COUNTRY: Record<string, string> = { MX: "México", DE: "Alemania", ES: "España", US: "Estados Unidos", AR: "Argentina", CO: "Colombia", CL: "Chile", BR: "Brasil" }
    const res = await searchWikidata(clean, opts.country ? COUNTRY[opts.country] : undefined)
    qid = res.find(r => PLACE_HINT.test(r.description ?? ""))?.id ?? res[0]?.id ?? null
  }
  if (!qid) return null
  cacheSet(key, qid)
  return wikiInfo(qid)
}

/** Political party by name or abbreviation (optionally a known Wikidata id). */
export async function partyInfo(name: string, opts: { qid?: string; country?: string } = {}): Promise<WikiInfo | null> {
  if (opts.qid) return wikiInfo(opts.qid)
  const key = `party:${name}:${opts.country ?? ""}`
  const hit = cacheGet<string>(key); if (hit) return wikiInfo(hit)
  const res = await searchWikidata(name, "part")
  for (const r of res.slice(0, 5)) {
    const info = await wikiInfo(r.id)
    if (info?.kind === "party") { cacheSet(key, r.id); return info }
  }
  return null
}
