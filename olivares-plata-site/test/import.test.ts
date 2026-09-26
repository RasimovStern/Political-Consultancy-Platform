/** Importer tests: run with `npm run test:import`. Reads the fixtures with the same parser the admin page uses. */
import { readFileSync } from "node:fs"
import { readWorkbook, parseCsv } from "@/lib/read-spreadsheet"
import { importSurvey, looksLikePoll } from "@/lib/survey-import"
import { importDataset, latest } from "@/lib/dataset-import"
import { understand, pctOf, labelOf, yearOf } from "@/lib/dataset-schema"
import type { Block } from "@/content/types"
import { interpret, labelFromVerbatims, repairMojibake, fileNameHints } from "@/lib/survey-interpreter"
import { buildCompletionBook } from "@/lib/codebook-template"

let failed = 0
const ok = (cond: unknown, msg: string) => { console.log(`${cond ? "  ✓" : "  ✗"} ${msg}`); if (!cond) failed++ }
const read = (f: string) => { const b = readFileSync(`test/fixtures/${f}`); return readWorkbook(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, f) }
const load = async (f: string, o: Record<string, string> = {}, name = "") => importSurvey(read(f), o, name)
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

console.log("\n11) Base cruda · una fila por entrevista, sin etiquetas ni Ficha (BASE_TEL_SLP_SEP2026)")
{
  const F = "prueba-BASE_TEL_SLP_SEP2026.xlsx"
  const sheets = read(F)
  ok(looksLikePoll(sheets), "raw base on «Sheet1» is recognised as a poll, not as a data table")
  const r = await load(F, {}, F)
  const rd = r.reading!
  ok(r.poll && r.stats.format === "datos" && r.stats.respondents === 300, `imports 300 interviews without Ficha (got ${r.stats.respondents})`)
  const role = (n: string) => rd.columns.find(c => c.name === n)?.role
  ok(role("FOLIO") === "id" && role("POND") === "weight" && role("FECHA") === "date" && role("MUNICIPIO") === "geo", "folio, weight, date and municipality recognised")
  ok(role("TELEFONO") === "pii", "phone numbers flagged as personal data")
  ok(!JSON.stringify(r.poll).includes("444"), "no phone number reaches the poll JSON")
  ok(role("TIPO") === "constant" && role("FILTRO") === "constant", "constant columns ignored")
  ok(role("SEXO") === "demographic" && role("EDAD") === "age" && role("E") === "demographic" && role("F") === "demographic", "SEXO, EDAD and trailing E/F go to the sample profile")
  ok(role("P1") === "open" && role("P1_COD") === "coded-open", "open answer P1 paired with P1_COD")
  ok(rd.batteries.map(b => b.stem).join() === "P4,P6", `batteries P4 and P6 (got ${rd.batteries.map(b => b.stem).join()})`)
  ok(r.poll?.state === "San Luis Potosí" && r.poll.published.startsWith("2026-09"), `state and month from the file name (got ${r.poll?.state}, ${r.poll?.published})`)
  ok(r.poll?.ficha.find(f => f.label === "Método")?.value === "Telefónica", "method «TEL» → Telefónica")
  ok(/de septiembre de 2026/.test(r.poll?.ficha.find(f => f.label === "Fecha de levantamiento")?.value ?? ""), "fieldwork period from the Excel serial dates")
  ok(r.issues.some(i => i.where === "Ficha deducida") && r.issues.some(i => i.where === "Datos personales"), "deduced ficha and personal data are reported")
  ok(r.issues.some(i => /acentos/.test(i.message)), "broken accents repaired and reported")

  const all = blocks(r)
  const p1 = byId(r, "p1-cod")
  ok(p1?.kind === "dist" && p1.order === "value", "coded open answer → ranking by size")
  ok(p1?.kind === "dist" && p1.rows[0].label === "Inseguridad", `category 1 named from the verbatims (got ${p1?.kind === "dist" ? p1.rows[0].label : ""})`)
  ok(p1?.kind === "dist" && p1.rows[p1.rows.length - 1].missing && p1.rows[p1.rows.length - 1].label === "No sabe / No contesta", "99 → No sabe / No contesta, last")
  ok(p1?.kind === "dist" && (p1.quotes?.length ?? 0) >= 2 && !p1.quotes!.some(q => q.includes("Ã")), "verbatim examples, with repaired accents")
  const p2 = byId(r, "p2")
  ok(p2?.kind === "split" && p2.rows.map(x => x.tone).join() === "a,b,c", "3 answers → split with three different colours (no gold twice)")
  ok(p2?.kind === "split" && p2.rows.map(x => x.label).join() === "Opción 1,Opción 2,Opción 3" && p2.pending, "questionnaire order, marked «texto pendiente»")
  const p5 = byId(r, "p5")
  ok(p5?.kind === "dist" && p5.order === "code" && p5.rows.map(x => x.label).join().startsWith("Opción 1,Opción 2,Opción 3"), "unlabelled 5-code question keeps questionnaire order")
  ok(p5?.kind === "dist" && p5.rows[p5.rows.length - 1].missing, "its 99 is grey and last")
  const p4 = byId(r, "p4")
  ok(p4?.kind === "stack" && p4.rows.length === 3 && p4.legend.length === 3, "battery P4A–C → one stacked chart, 3 rows")
  ok(!all.some(b => ["sexo", "edad", "e", "f", "tipo", "filtro", "folio", "telefono"].includes(b.id)), "no profile or meta column charted as a result")
  const prof = byId(r, "perfil")
  ok(prof?.kind === "profile" && prof.panels.map(p => p.title).join() === "Municipio,Sexo,Edad,E,F", `profile panels (got ${prof?.kind === "profile" ? prof.panels.map(p => p.title).join() : ""})`)
  ok(prof?.kind === "profile" && prof.panels[1].rows[0].label === "Hombre", "SEXO 1/2 → Hombre/Mujer (INEGI convention, listed as an assumption)")
  ok(r.poll?.sections.map(s => s.title).join() === "Resultados,Perfil de la muestra", "results first, profile last")

  // Weighted % recomputed by hand
  const d = sheets[0].data, h = d[0].map(String), iP = h.indexOf("P2"), iW = h.indexOf("POND")
  let w1 = 0, wt = 0; for (const row of d.slice(1)) { const w = Number(row[iW]); wt += w; if (row[iP] === 1) w1 += w }
  ok(p2?.kind === "split" && Math.abs(p2.rows[0].value - Math.round((w1 / wt) * 1000) / 10) < 0.05, `weighted % matches a hand computation (${(w1 / wt * 100).toFixed(1)})`)
}

console.log("\n12) Libro para completar · ida y vuelta")
{
  const F = "prueba-BASE_TEL_SLP_SEP2026.xlsx"
  const sheets = read(F)
  const first = await load(F, {}, F)
  const book = buildCompletionBook(first.reading!, sheets[0])
  ok(book.map(s => s.sheet).join() === "Instrucciones,Ficha,Preguntas,Etiquetas,Datos", "sheets Instrucciones, Ficha, Preguntas, Etiquetas, Datos")
  const datos = book.find(s => s.sheet === "Datos")!.rows
  ok(!datos[0].includes("TELEFONO"), "personal data removed from the copy")
  const etiq = book.find(s => s.sheet === "Etiquetas")!.rows
  ok(etiq.some(r => r[2] === "Inseguridad") && etiq.some(r => r[2] === "Hombre"), "deduced labels are prefilled")
  // Staff fill in P2 and the P4 battery, then upload again
  const preg = book.find(s => s.sheet === "Preguntas")!.rows
  const setQ = (col: string, q: string) => { const row = preg.find(r => r[0] === col)!; row[1] = q }
  setQ("P2", "¿Usted aprueba o desaprueba la forma de gobernar del gobernador?"); setQ("P4", "¿Qué tanto confía en…?")
  setQ("P4A", "El gobernador"); setQ("P4B", "Los diputados"); setQ("P4C", "La policía estatal")
  const p2i = etiq.findIndex(r => r[0] === "P2")
  etiq[p2i][2] = "Aprueba"; etiq[p2i + 1][2] = "Desaprueba"; etiq[p2i + 2][2] = "No sabe"
  const ficha = book.find(s => s.sheet === "Ficha")!.rows
  ficha.find(r => r[0] === "Titular")![1] = "La inseguridad es el principal problema para 1 de cada 2 potosinos."
  const again = importSurvey(book.map(s => ({ sheet: s.sheet, data: s.rows })), {}, "completo.xlsx")
  const p2 = again.poll?.sections.flatMap(s => s.blocks).find(b => b.id === "p2")
  ok(p2?.kind === "split" && p2.question.startsWith("¿Usted aprueba") && !p2.pending, "question text used, «pendiente» gone")
  ok(p2?.kind === "split" && p2.rows.map(x => `${x.label}:${x.tone}`).join() === "Aprueba:a,Desaprueba:b,No sabe:neutral", `labels used, No sabe grey (got ${p2?.kind === "split" ? p2.rows.map(x => `${x.label}:${x.tone}`).join() : ""})`)
  const p4 = again.poll?.sections.flatMap(s => s.blocks).find(b => b.id === "p4")
  ok(p4?.kind === "stack" && p4.question === "¿Qué tanto confía en…?" && p4.rows[0].label === "El gobernador", "battery takes its shared question and item texts")
  ok(again.poll?.headline.startsWith("La inseguridad"), "headline from Ficha")
  ok(again.poll?.state === "San Luis Potosí", "prefilled Estado survives the round trip")
}

console.log("\n13) Piezas del intérprete")
{
  ok(repairMojibake("Gente que no estÃ© peleando") === "Gente que no esté peleando", "«estÃ©» → «esté»")
  ok(repairMojibake("Corrupción") === "Corrupción", "clean text untouched")
  const h = fileNameHints("70893521-BASE_TEL_SLP_SEP2026.xlsx")
  ok(h.find(x => x.field === "Estado")?.value === "San Luis Potosí" && h.find(x => x.field === "Mes")?.value === "2026-09" && h.find(x => x.field === "Método")?.value === "Telefónica", "upload prefix ignored; SLP, SEP2026, TEL read")
  ok(fileNameHints("10eab410-BASE_TEL_SLP_SEP2026.xlsx").find(x => x.field === "Estado")?.value === "San Luis Potosí", "8-hex upload prefix ignored")
  ok(fileNameHints("feb2026-SON.xlsx").find(x => x.field === "Mes")?.value === "2026-02", "«feb2026» is a month, not an upload prefix")
  ok(fileNameHints("encuesta_final.xlsx").length === 0, "no hints from a plain name")
  ok(labelFromVerbatims(["desempleo", "sueldos", "todo caro"]) === undefined, "no label when answers share no theme")
  ok(labelFromVerbatims(["Basura en las calles", "recolección de basura", "basura", "luz"]) === "Basura", "shared word → label")
  const small = interpret({ sheet: "x", data: [["id", "q1"], [1, 1], [2, 2]] })
  ok(small.respondents === 2, "tiny sheets don't crash")
}

console.log(failed ? `\n${failed} FAILED\n` : "\nAll import tests passed.\n")
process.exit(failed ? 1 : 0)
