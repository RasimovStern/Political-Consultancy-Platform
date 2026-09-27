/** Wikipedia/Wikidata client tests with mocked API responses (real response shapes, test values). */
import { setFetcher, placeInfo, partyInfo } from "@/lib/wikipedia"

const store = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: k => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: k => void store.delete(k),
  clear: () => store.clear(), key: () => null, length: 0,
} as Storage

let failed = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? "  ✓" : "  ✗"} ${m}`); if (!c) failed++ }
const calls: string[] = []
const q = (v: string) => ({ datavalue: { value: v } })
const item = (id: string) => ({ mainsnak: { datavalue: { value: { id } } } })
const qty = (amount: string, unit: string, date?: string, rank = "normal") => ({ rank, mainsnak: { datavalue: { value: { amount, unit: `http://www.wikidata.org/entity/${unit}` } } }, ...(date ? { qualifiers: { P585: [{ datavalue: { value: { time: `+${date}T00:00:00Z` } } }] } } : {}) })
const R = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

setFetcher(((url: string) => {
  calls.push(String(url)); const u = String(url)
  if (u.includes("query.wikidata.org")) return R({ results: { bindings: u.includes("08111000") ? [{ i: { value: "http://www.wikidata.org/entity/Q1022" } }] : [] } })
  if (u.includes("wbsearchentities") && u.includes("Morena")) return R({ search: [{ id: "Q24034", label: "Morena", description: "partido político de México" }] })
  if (u.includes("wbsearchentities")) return R({ search: [] })
  if (u.includes("wbgetentities") && u.includes("props=labels&")) return R({ entities: {
    Q100: { labels: { es: { value: "Alcaldesa de prueba" } } }, Q985: { labels: { es: { value: "Baden-Wurtemberg" } } },
    Q200: { labels: { es: { value: "nacionalismo de izquierda" } } }, Q201: { labels: { es: { value: "populismo" } } }, Q96: { labels: { es: { value: "México" } } }, Q300: { labels: { es: { value: "Dirigente de prueba" } } } } })
  if (u.includes("wbgetentities") && u.includes("Q1022")) return R({ entities: { Q1022: {
    id: "Q1022", labels: { es: { value: "Stuttgart" } }, descriptions: { es: { value: "ciudad de Alemania" } }, sitelinks: { eswiki: { title: "Stuttgart" } },
    claims: { P31: [item("Q1549591")], P1082: [qty("+600000", "Q199", "2015-12-31"), qty("+626275", "Q199", "2023-12-31"), qty("+610000", "Q199", "2019-12-31", "preferred")],
      P2046: [qty("+207.35", "Q712226")], P6: [item("Q100")], P131: [item("Q985")], P856: [{ mainsnak: q("https://www.stuttgart.de/") }] } } } })
  if (u.includes("wbgetentities") && u.includes("Q24034")) return R({ entities: { Q24034: {
    id: "Q24034", labels: { es: { value: "Morena" } }, descriptions: { es: { value: "partido político de México" } }, sitelinks: { eswiki: { title: "Morena (partido político)" } },
    claims: { P31: [item("Q7278")], P571: [{ mainsnak: { datavalue: { value: { time: "+2014-07-09T00:00:00Z" } } } }], P1142: [item("Q200"), item("Q201")], P488: [item("Q300")], P17: [item("Q96")] } } } })
  if (u.includes("rest_v1/page/summary")) return R({ type: "standard", extract: "Resumen de prueba.", description: "desc", content_urls: { desktop: { page: "https://es.wikipedia.org/wiki/X" } }, thumbnail: { source: "https://upload.wikimedia.org/x.png" } })
  return Promise.resolve(new Response("{}", { status: 404 }))
}) as typeof fetch)

console.log("\n1) Municipio por clave oficial (AGS → P439)")
{
  const i = await placeInfo("Stuttgart, Landeshaupstadt", { country: "DE", ags: "8111000" })
  ok(calls.some(c => c.includes("query.wikidata.org") && c.includes("08111000")), "AGS padded to 8 digits and matched on P439")
  ok(i?.kind === "place" && i.title === "Stuttgart", `place Stuttgart (got ${i?.kind} ${i?.title})`)
  ok(i?.population?.value === 626275 && i.population.year === "2023", `latest population by date: 626,275 (2023) (got ${i?.population?.value} ${i?.population?.year})`)
  ok(i?.areaKm2 === 207.35 && i.facts.some(f => f.label === "Densidad" && f.value.startsWith("3,020")), "area in km² and density")
  ok(i?.facts.find(f => f.label === "Gobierno")?.value === "Alcaldesa de prueba" && i.facts.find(f => f.label === "Ubicación")?.value === "Baden-Wurtemberg", "labels resolved for P6 and P131")
  ok(i?.extract === "Resumen de prueba." && i.url?.includes("wikipedia.org"), "Wikipedia summary attached")
  const n = calls.length; await placeInfo("Stuttgart, Landeshaupstadt", { country: "DE", ags: "8111000" })
  ok(calls.length === n, "second lookup served from cache (no new requests)")
}
console.log("\n2) Partido por nombre")
{
  const i = await partyInfo("Morena", { country: "MX" })
  ok(i?.kind === "party", "detected as a political party (P31 = Q7278)")
  ok(i?.facts.find(f => f.label === "Fundación")?.value === "2014", "founded 2014")
  ok(i?.facts.find(f => f.label === "Ideología")?.value === "nacionalismo de izquierda, populismo", "ideology labels")
  ok(i?.facts.find(f => f.label === "País")?.value === "México", "country")
}
console.log("\n3) Sin resultados o sin conexión")
{
  ok(await placeInfo("Lugar que no existe") === null, "not found → null (card hides)")
  setFetcher((() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch)
  ok(await partyInfo("Partido nuevo") === null, "network blocked → null, no exception")
}
console.log(failed ? `\n${failed} FAILED\n` : "\nAll wiki tests passed.\n"); process.exit(failed ? 1 : 0)
