/** Importer tests: run with `npm run test:import`. Reads the fixtures with the same parser the admin page uses. */
import { readFileSync } from "node:fs"
import { readWorkbook, parseCsv } from "@/lib/read-spreadsheet"
import { importSurvey, looksLikePoll } from "@/lib/survey-import"
import { importDataset, latest } from "@/lib/dataset-import"
import { understand, pctOf, labelOf, yearOf } from "@/lib/dataset-schema"
import type { Block } from "@/content/types"

let failed = 0
const ok = (cond: unknown, msg: string) => { console.log(`${cond ? "  ✓" : "  ✗"} ${msg}`); if (!cond) failed++ }
const read = (f: string) => { const b = readFileSync(`test/fixtures/${f}`); return readWorkbook(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, f) }
const load = async (f: string, o: Record<string, string> = {}) => importSurvey(read(f), o)
const blocks = (r: Awaited<ReturnType<typeof load>>) => r.poll?.sections.flatMap(s => s.blocks) ?? []
const byId = (r: Awaited<ReturnType<typeof load>>, id: string) => blocks(r).find(b => b.id === id) as Block | undefined

console.log("\n1) Resultados · Sonora")
{
  const r = await load("prueba-resultados-sonora.xlsx")
  ok(r.poll, "produces a poll")
  ok(r.issues.every(i => i.level !== "error"), `no errors (${r.issues.filter(i => i.level === "error").map(i => i.message).join(" | ")})`)
  ok(r.stats.questions === 9 && r.stats.sections === 3, `9 questions in 3 sections (got ${r.stats.questions}/${r.stats.sections})`)
  ok(r.poll?.slug === "sonora-julio-2026", `slug sonora-julio-2026 (got ${r.poll?.slug})`)
  const p = byId(r, "partido")
  ok(p?.kind === "party-bars", `party question → party-bars (got ${p?.kind})`)
  ok(p && "rows" in p && p.rows.find(x => x.label === "Morena")?.value === 32, "Excel fractions scaled: Morena 0.32 → 32")
  ok(p && "rows" in p && p.rows.find(x => x.label === "PAN")?.party === "pan", "PAN gets party colour key")
  const c = byId(r, "careos")
  ok(c?.kind === "careos" && c.panels.length === 3, "careos → 3 panels")
  ok(byId(r, "rechazo")?.kind === "party-hbars", "Tipo «rechazo» forces horizontal party bars")
  const m = byId(r, "morena")
  ok(m?.kind === "rank" && m.panels[1].base === "26% de la muestra", "subgroup panel keeps its base")
  const o = byId(r, "opinion")
  ok(o?.kind === "balance" && o.rows.length === 8 && o.rows[0].pos === 54, "opinion → balance, 8 people")
  const a = byId(r, "aprobacion")
  ok(a?.kind === "split" && !!a.flag, "119% approval is flagged, not drawn")
  ok(r.issues.some(i => i.message.includes("119")), "warning mentions 119%")
  const pr = byId(r, "programas")
  ok(pr?.kind === "split" && !pr.flag && pr.rows[0].tone === "a", "Sí/No → split, not flagged")
  ok(r.issues.some(i => i.where === "Ficha" && i.message.includes("Por confirmar")), "empty ficha fields reported")
  ok(r.poll?.preview[0]?.label === "Morena", "list preview starts with the leader (Morena)")
}

console.log("\n2) Datos · microdatos sintéticos (1,200)")
{
  const r = await load("prueba-microdatos.xlsx")
  ok(r.poll && r.stats.format === "datos", "produces a poll from microdata")
  ok(r.stats.respondents === 1200, `1,200 respondents (got ${r.stats.respondents})`)
  ok(r.stats.questions === 4, `4 questions from the Preguntas sheet (got ${r.stats.questions})`)
  ok(r.poll?.published === "2026-09-15", `dd/mm/aaaa parsed (got ${r.poll?.published})`)
  const p = byId(r, "p1-partido")
  const sum = p && "rows" in p ? p.rows.reduce((s, x) => s + x.value, 0) : 0
  ok(p?.kind === "party-bars" && Math.abs(sum - 100) < 0.6, `weighted % sum to 100 (got ${sum.toFixed(1)})`)
  const morena = p && "rows" in p ? p.rows.find(x => x.label === "Morena")!.value : 0
  ok(morena > 28 && morena < 38, `Morena ≈ 33% as generated (got ${morena})`)
  ok(p && "rows" in p && p.rows[p.rows.length - 1].label === "No sabe", "No sabe sorted last")
  ok(p && "rows" in p && p.rows.slice(0, 6).map(x => x.label).join(",") === "PAN,PRI,PVEM,PT,MC,Morena", `parties in ballot order (got ${p && "rows" in p ? p.rows.map(x => x.label).join(",") : ""})`)
  ok(byId(r, "p2-aprobacion")?.kind === "split", "3-option question → split")
  const f = r.poll?.ficha.find(x => x.label === "Margen de error")?.value
  ok(f === "±2.8%", `margin 0.028 shown as ±2.8% (got ${f})`)
}

console.log("\n3) Archivo con errores")
{
  const r = await load("prueba-errores.xlsx")
  ok(r.poll === null, "no poll when there are errors")
  const msgs = r.issues.map(i => i.message).join(" | ")
  ok(msgs.includes("Estado"), "missing Estado reported")
  ok(msgs.includes("Fecha de publicación"), "bad date reported")
  ok(msgs.includes("«ocho» no es un número"), "text in % reported with its value")
  ok(msgs.includes("«PNX» no reconocido"), "unknown party reported")
}


console.log("\n4) Formatos: .xls y .csv")
{
  const x = await load("prueba-resultados-sonora.xls")
  ok(x.poll && x.stats.questions === 9, `legacy .xls reads the same poll (${x.stats.questions} questions)`)
  const c0 = await load("prueba-resultados-latin1.csv")
  ok(c0.poll === null && c0.issues.some(i => i.where === "Ficha" && i.level === "error"), "CSV without Ficha asks for Estado/Fecha")
  const c = await load("prueba-resultados-latin1.csv", { "Estado": "Sonora", "Fecha de publicación": "2026-07-07" })
  ok(c.poll && c.stats.questions === 9, `CSV ( ; + Windows-1252) imports with the form values (${c.stats.questions} questions)`)
  const careo = c.poll?.sections.flatMap(s => s.blocks).find(b => b.id === "careos")
  ok(careo?.kind === "careos" && careo.panels[0].rows[0].label === "Antonio Astiazarán", "accents survive Latin-1 decoding (Astiazarán)")
}

console.log("\n5) Datos generales · Banco Mundial (.xls)")
{
  const sheets = read("worldbank-poblacion.xls")
  ok(!looksLikePoll(sheets), "not mistaken for a poll")
  const { dataset: d, problems } = importDataset(sheets)
  ok(d && d.timeSeries, "detected as a time series")
  ok(d?.sheet === "Data" && d.title === "Population, total", `sheet «Data», title from indicator (${d?.title})`)
  ok(d?.columns[0] === "1960", `starts in 1960 (got ${d?.columns[0]})`)
  const mx = d?.rows.find(r => r.code === "MEX")
  const lt = mx && latest(mx, d!.columns)
  ok(lt?.value === 131946900 && lt.column === "2025", `Mexico 2025 = 131,946,900 (got ${lt?.value} in ${lt?.column})`)
  ok(d?.aggregatesKnown && d.rows.find(r => r.code === "WLD")?.aggregate === true && mx?.aggregate === false, "World flagged as aggregate, Mexico not")
  ok(d?.source === "World Development Indicators", `source line read (${d?.source})`)
  ok(Array.isArray(problems), "problems list present")
}

console.log("\n6b) Datos negativos · migración neta (.xls)")
{
  const { dataset: d } = importDataset(read("worldbank-migracion.xls"))
  const mx = d?.rows.find(r => r.code === "MEX")
  ok(d?.title === "Net migration" && d.timeSeries, `title Net migration (got ${d?.title})`)
  ok(mx?.values[0] === -85591 && latest(mx!, d!.columns)?.value === -108037, "Mexico keeps its negative values (1960 −85,591; 2025 −108,037)")
}

console.log("\n7) Parser CSV")
{
  const r = parseCsv('a;b;c\r\n"x; y";"dijo ""sí""";\n"línea\nnueva";2,8;\n', ";")
  ok(r.length === 3 && r[0].join("|") === "a|b|c", "header row + CRLF")
  ok(r[1][0] === "x; y" && r[1][1] === 'dijo "sí"' && r[1][2] === null, "quoted separator, doubled quotes, empty last cell")
  ok(r[2][0] === "línea\nnueva" && r[2][1] === "2,8", "newline inside quotes, decimal comma kept as text")
}

console.log("\n8) Entender el archivo · elecciones municipales de Alemania (GERDA, 98,330 filas)")
{
  const s = understand(read("municipal_unharm.xlsx"))!
  const role = (n: string) => s.columns.find(c => c.name === n)?.role
  ok(s.kind === "electoral-panel" && s.country === "DE", `electoral panel in Germany (got ${s.kind}, ${s.country})`)
  ok(s.columns.filter(c => c.role === "flag").length === 10, "all 10 replaced_0_with_na_* columns ignored as quality flags")
  ok(role("cdu_csu") === "party-share" && s.columns.find(c => c.name === "linke_pds")?.party?.short === "Die Linke", "cdu_csu = party share; linke_pds recognised as Die Linke")
  ok(role("seats_afd") === "party-seats" && role("turnout") === "turnout" && role("eligible_voters") === "eligible", "seats, turnout and electorate recognised")
  ok(role("ags") === "id" && role("ags_name") === "name" && role("state_name") === "group" && role("election_type") === "category", "code, name, state and election type recognised")
  const stg = s.rows.find(r => labelOf(s, r) === "Stuttgart, Landeshaupstadt" && yearOf(s, r) === 1989)!
  const cdu = s.columns.find(c => c.name === "cdu_csu")!
  ok(Math.abs(pctOf(cdu, stg[cdu.index])! - 31.24) < 0.01, `Stuttgart 1989 CDU/CSU = 31.2% (got ${pctOf(cdu, stg[cdu.index])?.toFixed(2)})`)
  ok(s.columns.find(c => c.name === "gruene")?.party?.color === "#1AA037", "Grüne gets its party colour")
}

console.log("\n9) Entender el archivo · votos por partido (México, sintético)")
{
  const s = understand(read("prueba-municipal-mx.csv"))!
  const r = (n: string) => s.columns.find(c => c.name === n)
  ok(s.kind === "electoral-panel" && s.country === "MX", `electoral panel in Mexico (got ${s.kind}, ${s.country})`)
  ok(r("MORENA")?.role === "party-votes" && r("MORENA")?.party?.short === "Morena", "MORENA column = vote counts for Morena")
  ok(r("Lista nominal")?.role === "eligible" && r("Votos válidos")?.role === "valid" && r("Año")?.role === "time", "lista nominal, votos válidos and año recognised")
  ok(r("Nulos")?.party?.id === "x-null", "Nulos recognised as null votes (never shown as a party)")
  ok(r("Candidatos no registrados")?.party?.id === "x-other", "Candidatos no registrados = Otros")
  ok(s.years.join(",") === "2018,2021,2024", `years 2018, 2021, 2024 (got ${s.years.join(",")})`)
}

console.log("\n10) Tablas que no son electorales siguen igual")
{
  ok(understand(read("worldbank-migracion.xls"))?.kind === "table", "World Bank file is a plain table")
  ok(understand(read("poblacion-latam.csv"))?.kind === "table", "population CSV is a plain table")
}

console.log("\n6) Datos generales · CSV UTF-8")
{
  const sheets = read("poblacion-latam.csv")
  const { dataset: d } = importDataset(sheets)
  ok(d?.rows.length === 6 && d.timeSeries, `6 countries, time series (got ${d?.rows.length})`)
  ok(d?.rows.find(r => r.label === "Mexico")?.code === "MEX", "code column detected")
}

console.log(failed ? `\n${failed} FAILED\n` : "\nAll import tests passed.\n")
process.exit(failed ? 1 : 0)
