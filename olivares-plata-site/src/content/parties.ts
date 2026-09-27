/**
 * Party registry used to recognise party columns in any spreadsheet and colour them.
 *
 * Seed data: names, abbreviations and colours follow the conventions of Wikipedia's party
 * colour templates (Module:Political party). Colours are approximations of those
 * values, and Mexico uses this site's own party palette so every chart matches.
 * Parties not listed here are looked up live on Wikidata (the database behind Wikipedia)
 * from the admin page, via lookupPartyOnWikidata(). Results are cached in the browser.
 */
export type Party = {
  id: string            // stable key, e.g. "de-spd"
  country: string       // ISO 3166-1 alpha-2, or "*" for generic groups
  short: string         // label shown on charts
  name: string          // full name
  color: string         // bar/line colour
  aliases: string[]     // normalised spellings found in data files (column names, labels)
  generic?: boolean     // Otros / No sabe / Ninguno …
  source?: "seed" | "wikidata"
}

const P = (id: string, country: string, short: string, name: string, color: string, aliases: string[] = [], generic = false): Party =>
  ({ id, country, short, name, color, aliases, generic, source: "seed" })

export const PARTY_SEED: Party[] = [
  // ---- Mexico (colours = site palette, so polls and imports match)
  P("mx-pan", "MX", "PAN", "Partido Acción Nacional", "#1D4E9E", ["pan", "accion nacional", "partido accion nacional"]),
  P("mx-pri", "MX", "PRI", "Partido Revolucionario Institucional", "#D9272E", ["pri", "revolucionario institucional"]),
  P("mx-prd", "MX", "PRD", "Partido de la Revolución Democrática", "#F2C200", ["prd", "revolucion democratica"]),
  P("mx-pvem", "MX", "PVEM", "Partido Verde Ecologista de México", "#3FA535", ["pvem", "verde", "partido verde", "verde ecologista"]),
  P("mx-pt", "MX", "PT", "Partido del Trabajo", "#E9B600", ["pt", "partido del trabajo"]),
  P("mx-mc", "MX", "MC", "Movimiento Ciudadano", "#E8620E", ["mc", "movimiento ciudadano", "convergencia"]),
  P("mx-morena", "MX", "Morena", "Morena", "#7A1E2E", ["morena", "movimiento regeneracion nacional"]),
  P("mx-pes", "MX", "PES", "Partido Encuentro Solidario", "#6D2E8A", ["pes", "encuentro social", "encuentro solidario"]),
  P("mx-na", "MX", "NA", "Nueva Alianza", "#00A4B4", ["panal", "nueva alianza"]),
  P("mx-ind", "MX", "Indep.", "Candidatura independiente", "#8A8F99", ["independiente", "independientes", "candidato independiente", "ci"]),

  // ---- Germany
  P("de-cdu-csu", "DE", "CDU/CSU", "CDU/CSU (Unión)", "#000000", ["cdu csu", "cdu_csu", "union", "cdu/csu", "cducsu"]),
  P("de-cdu", "DE", "CDU", "Christlich Demokratische Union", "#000000", ["cdu"]),
  P("de-csu", "DE", "CSU", "Christlich-Soziale Union in Bayern", "#008AC5", ["csu"]),
  P("de-spd", "DE", "SPD", "Sozialdemokratische Partei Deutschlands", "#E3000F", ["spd"]),
  P("de-gruene", "DE", "Grüne", "Bündnis 90/Die Grünen", "#1AA037", ["gruene", "grune", "grunen", "die grunen", "b90 grune", "b90/grune", "bundnis 90 die grunen", "greens"]),
  P("de-fdp", "DE", "FDP", "Freie Demokratische Partei", "#FFED00", ["fdp", "f d p"]),
  P("de-linke", "DE", "Die Linke", "Die Linke (antes PDS)", "#BE3075", ["linke", "die linke", "linke pds", "linke_pds", "pds"]),
  P("de-afd", "DE", "AfD", "Alternative für Deutschland", "#009EE0", ["afd", "alternative fur deutschland"]),
  P("de-bsw", "DE", "BSW", "Bündnis Sahra Wagenknecht", "#7D254F", ["bsw", "bundnis sahra wagenknecht"]),
  P("de-fw", "DE", "Freie Wähler", "Freie Wähler", "#F7A800", ["freie wahler", "freie_wahler", "fw", "freie waehler"]),
  P("de-piraten", "DE", "Piraten", "Piratenpartei Deutschland", "#FF8800", ["piraten", "piratenpartei"]),
  P("de-partei", "DE", "Die PARTEI", "Die PARTEI", "#B5152B", ["die partei", "die_partei"]),
  P("de-npd", "DE", "NPD", "Nationaldemokratische Partei Deutschlands", "#8B4726", ["npd", "die heimat"]),
  P("de-oedp", "DE", "ÖDP", "Ökologisch-Demokratische Partei", "#FF6400", ["odp", "oedp"]),
  P("de-ssw", "DE", "SSW", "Südschleswigscher Wählerverband", "#003C8F", ["ssw"]),

  // ---- Spain
  P("es-psoe", "ES", "PSOE", "Partido Socialista Obrero Español", "#E30613", ["psoe"]),
  P("es-pp", "ES", "PP", "Partido Popular", "#1D84CE", ["pp", "partido popular"]),
  P("es-vox", "ES", "Vox", "Vox", "#63BE21", ["vox"]),
  P("es-sumar", "ES", "Sumar", "Sumar", "#E51C55", ["sumar"]),
  P("es-podemos", "ES", "Podemos", "Podemos", "#6B1F5F", ["podemos", "unidas podemos"]),
  P("es-cs", "ES", "Cs", "Ciudadanos", "#EB6109", ["cs", "ciudadanos"]),
  // ---- United States
  P("us-dem", "US", "Dem.", "Democratic Party", "#3333FF", ["democratic", "democrats", "dem", "democratic party"]),
  P("us-rep", "US", "Rep.", "Republican Party", "#E81B23", ["republican", "republicans", "rep", "gop", "republican party"]),
  // ---- United Kingdom
  P("gb-lab", "GB", "Labour", "Labour Party", "#E4003B", ["labour", "lab", "labour party"]),
  P("gb-con", "GB", "Conservative", "Conservative Party", "#0087DC", ["conservative", "con", "conservatives", "tory", "tories"]),
  P("gb-ld", "GB", "Lib Dem", "Liberal Democrats", "#FAA61A", ["lib dem", "libdem", "liberal democrats", "ld"]),
  P("gb-reform", "GB", "Reform", "Reform UK", "#12B6CF", ["reform", "reform uk"]),
  P("gb-snp", "GB", "SNP", "Scottish National Party", "#FDF38E", ["snp"]),
  // ---- France
  P("fr-rn", "FR", "RN", "Rassemblement national", "#0D378A", ["rn", "rassemblement national", "front national", "fn"]),
  P("fr-re", "FR", "RE", "Renaissance", "#FFD600", ["renaissance", "ensemble", "lrem", "en marche"]),
  P("fr-lfi", "FR", "LFI", "La France insoumise", "#CC2443", ["lfi", "france insoumise"]),
  P("fr-lr", "FR", "LR", "Les Républicains", "#0066CC", ["lr", "les republicains"]),
  P("fr-ps", "FR", "PS", "Parti socialiste", "#FF8080", ["ps", "parti socialiste"]),
  // ---- Latin America
  P("br-pt", "BR", "PT", "Partido dos Trabalhadores", "#CC0000", ["partido dos trabalhadores"]),
  P("br-pl", "BR", "PL", "Partido Liberal", "#0F0C83", ["partido liberal"]),
  P("ar-up", "AR", "UxP", "Unión por la Patria", "#1B9AD8", ["union por la patria", "uxp", "frente de todos"]),
  P("ar-lla", "AR", "LLA", "La Libertad Avanza", "#6B2F9E", ["la libertad avanza", "lla"]),
  P("ar-jxc", "AR", "JxC", "Juntos por el Cambio", "#F2C300", ["juntos por el cambio", "jxc", "cambiemos"]),
  P("co-pl", "CO", "Liberal", "Partido Liberal Colombiano", "#E3000F", ["partido liberal colombiano"]),
  P("co-cd", "CO", "CD", "Centro Democrático", "#1E4A8C", ["centro democratico"]),
  P("co-ph", "CO", "Pacto", "Pacto Histórico", "#7B2D8E", ["pacto historico"]),
  P("cl-rn", "CL", "RN", "Renovación Nacional", "#0A3A87", ["renovacion nacional"]),
  P("cl-rep", "CL", "PRep", "Partido Republicano (Chile)", "#1F2A44", ["partido republicano"]),
  P("cl-fa", "CL", "FA", "Frente Amplio (Chile)", "#8E1F58", ["frente amplio"]),

  // ---- Generic groups (any country)
  P("x-other", "*", "Otros", "Otros partidos", "#9AA0A6", ["other", "others", "otro", "otros", "sonstige", "andere", "autres", "outros", "rest", "candidatos no registrados", "candidato no registrado", "no registrados", "cnr"], true),
  P("x-none", "*", "Ninguno", "Ninguno", "#6B7180", ["ninguno", "ninguna", "none", "keine", "nadie"], true),
  P("x-dk", "*", "No sabe", "No sabe / No contesta", "#C4C8D0", ["no sabe", "ns", "ns/nc", "nsnc", "no contesto", "dont know", "weiss nicht"], true),
  P("x-null", "*", "Nulos", "Votos nulos", "#B8BCC6", ["nulos", "votos nulos", "null", "invalid", "ungultig"], true),
]

/* ---------------- lookup ---------------- */

export const normParty = (s: unknown) => String(s ?? "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/ß/g, "ss").replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim()

/** Strip column-name wrappers: "seats_spd", "votes_afd", "pct_morena", "morena_pct" → the party part. */
export function partyPart(col: string): { base: string; measure: "share" | "seats" | "votes" | null } {
  const n = normParty(col)
  const m = n.match(/^(seats?|sitze|escanos|mandate|votes?|votos|stimmen|share|pct|porc|anteil)\s+(.+)$/)
  if (m) return { base: m[2], measure: /^(seat|sitz|escan|mandat)/.test(m[1]) ? "seats" : /^(vote|voto|stimm)/.test(m[1]) ? "votes" : "share" }
  const k = n.match(/^(.+?)\s+(seats?|votes?|votos|pct|share|porc)$/)
  if (k) return { base: k[1], measure: /^seat/.test(k[2]) ? "seats" : /^vot/.test(k[2]) ? "votes" : "share" }
  return { base: n, measure: null }
}

function allParties(): Party[] { return [...PARTY_SEED, ...cachedWikidata()] }

/**
 * Find a party for a label or column name. `country` (ISO) breaks ties such as "PT"
 * (Mexico's Partido del Trabajo vs Brazil's Partido dos Trabalhadores).
 */
export function findParty(label: string, country?: string): Party | undefined {
  const n = normParty(label); if (!n) return undefined
  const hits = allParties().filter(p => p.aliases.includes(n) || normParty(p.short) === n || normParty(p.name) === n)
  if (!hits.length) return undefined
  return hits.find(p => p.country === country) ?? hits.find(p => p.generic) ?? hits.sort((a, b) => (a.country === "MX" ? -1 : b.country === "MX" ? 1 : 0))[0]
}

/* ---------------- Wikidata (live, from the visitor's browser) ---------------- */

const CACHE_KEY = "op:partidos-wikidata:v1"
function cachedWikidata(): Party[] {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "[]") } catch { return [] }
}
function saveWikidata(p: Party) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify([...cachedWikidata().filter(x => x.id !== p.id), p])) } catch { /* storage unavailable */ }
}

/**
 * Looks up a party on Wikidata by name or abbreviation: political party (Q7278, including
 * subclasses), with its official colour (P465), short name (P1813) and country (P17).
 * Returns null when offline, blocked or not found; the importer then uses neutral colours.
 */
export async function lookupPartyOnWikidata(label: string, countryHint?: string): Promise<Party | null> {
  const q = label.replace(/[_]+/g, " ").trim()
  if (q.length < 2) return null
  const esc = q.replace(/["\\\\]/g, "")
  const sparql = `SELECT ?p ?pLabel ?short ?color ?cc WHERE {
    { ?p rdfs:label ?l . FILTER(LCASE(STR(?l)) = LCASE("${esc}")) } UNION { ?p wdt:P1813 ?s . FILTER(LCASE(STR(?s)) = LCASE("${esc}")) } UNION { ?p skos:altLabel ?a . FILTER(LCASE(STR(?a)) = LCASE("${esc}")) }
    ?p wdt:P31/wdt:P279* wd:Q7278 .
    OPTIONAL { ?p wdt:P465 ?color } OPTIONAL { ?p wdt:P1813 ?short } OPTIONAL { ?p wdt:P17 ?c . ?c wdt:P297 ?cc }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en,de,fr,pt". }
  } LIMIT 20`
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`, { signal: ctrl.signal, headers: { Accept: "application/sparql-results+json" } })
    clearTimeout(t)
    if (!r.ok) return null
    const rows = (await r.json()).results.bindings as Record<string, { value: string }>[]
    if (!rows.length) return null
    const best = rows.find(b => b.cc?.value === countryHint && b.color) ?? rows.find(b => b.color) ?? rows[0]
    const party: Party = {
      id: "wd-" + best.p.value.split("/").pop(), country: best.cc?.value ?? "?", short: best.short?.value ?? q,
      name: best.pLabel.value, color: best.color ? `#${best.color.value}` : "#8A8F99", aliases: [normParty(q)], source: "wikidata",
    }
    saveWikidata(party)
    return party
  } catch { return null }
}
