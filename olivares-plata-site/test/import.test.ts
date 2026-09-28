/** Importer tests: run with `npm run test:import`. Reads the fixtures with the same parser the admin page uses. */
import { readFileSync } from "node:fs"
import { readWorkbook, parseCsv } from "@/lib/read-spreadsheet"
import { importSurvey, looksLikePoll } from "@/lib/survey-import"
import type { Block } from "@/content/types"
import { interpret, repairMojibake, fileNameHints } from "@/lib/survey-interpreter"
import { applyEdits, blockLabels } from "@/lib/poll-edits"
import { readDocx } from "@/lib/docx"
import { parseQuestionnaire, matchQuestionnaire } from "@/lib/questionnaire"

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
  ok(r.fields["Estado"] && r.fields["Fecha de publicación"], "form fields come back prefilled from the Ficha sheet")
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

console.log("\n6) Parser CSV")
{
  const r = parseCsv('a;b;c\r\n"x; y";"dijo ""sí""";\n"línea\nnueva";2,8;\n', ";")
  ok(r.length === 3 && r[0].join("|") === "a|b|c", "header row + CRLF")
  ok(r[1][0] === "x; y" && r[1][1] === 'dijo "sí"' && r[1][2] === null, "quoted separator, doubled quotes, empty last cell")
  ok(r[2][0] === "línea\nnueva" && r[2][1] === "2,8", "newline inside quotes, decimal comma kept as text")
}

console.log("\n5) Base de entrevistas · formato BASE_TEL, sin etiquetas ni Ficha")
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
  ok(role("TIPO") === "constant" && role("FILTRO") === "constant", "control columns TIPO and FILTRO not charted")
  ok(role("SEXO") === "demographic" && role("EDAD") === "age" && role("E") === "demographic" && role("F") === "demographic", "SEXO, EDAD and trailing E/F go to the sample profile")
  ok(role("P1") === "open" && role("P1_COD") === "coded-open", "open answer P1 paired with P1_COD")
  ok(rd.batteries.map(b => b.stem).join() === "P4,P6", `batteries P4 and P6 (got ${rd.batteries.map(b => b.stem).join()})`)
  ok(r.poll?.state === "San Luis Potosí" && r.poll.published.startsWith("2026-09"), `state and month from the file name (got ${r.poll?.state}, ${r.poll?.published})`)
  ok(r.poll?.ficha.find(f => f.label === "Método")?.value === "Telefónica", "method «TEL» → Telefónica")
  ok(/de septiembre de 2026/.test(r.poll?.ficha.find(f => f.label === "Fecha de levantamiento")?.value ?? ""), "fieldwork period from the Excel serial dates")
  ok(r.issues.some(i => i.where === "Datos personales"), "personal data column reported")
  ok(r.issues.some(i => /acentos/.test(i.message)), "broken accents repaired and reported")

  const all = blocks(r)
  const p1 = byId(r, "p1-cod")
  ok(p1?.kind === "dist" && p1.order === "value", "coded open answer → ranking by size")
  ok(p1?.kind === "dist" && p1.rows.every(x => x.missing || /^Opción \d+$/.test(x.label)), "codes without labels stay «Opción N» (named in the form or by the questionnaire, never guessed)")
  ok(p1?.kind === "dist" && p1.rows[p1.rows.length - 1].missing && p1.rows[p1.rows.length - 1].label === "No sabe / No contesta", "99 → No sabe / No contesta, last")
  ok(p1?.kind === "dist" && (p1.quotes?.length ?? 0) >= 2 && !p1.quotes!.some(q => q.includes("Ã")), "verbatim examples, with repaired accents")
  ok(Object.values(r.examples?.["p1-cod"] ?? {}).every(v => v.length > 0) && Object.keys(r.examples?.["p1-cod"] ?? {}).length >= 3, "form gets real answers next to each code of the open question (to name them by hand)")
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

console.log("\n7) Piezas del lector")
{
  ok(repairMojibake("Gente que no estÃ© peleando") === "Gente que no esté peleando", "«estÃ©» → «esté»")
  ok(repairMojibake("Corrupción") === "Corrupción", "clean text untouched")
  const h = fileNameHints("70893521-BASE_TEL_SLP_SEP2026.xlsx")
  ok(h.find(x => x.field === "Estado")?.value === "San Luis Potosí" && h.find(x => x.field === "Mes")?.value === "2026-09" && h.find(x => x.field === "Método")?.value === "Telefónica", "upload prefix ignored; SLP, SEP2026, TEL read")
  ok(fileNameHints("10eab410-BASE_TEL_SLP_SEP2026.xlsx").find(x => x.field === "Estado")?.value === "San Luis Potosí", "8-hex upload prefix ignored")
  ok(fileNameHints("feb2026-SON.xlsx").find(x => x.field === "Mes")?.value === "2026-02", "«feb2026» is a month, not an upload prefix")
  ok(fileNameHints("encuesta_final.xlsx").length === 0, "no hints from a plain name")
  const small = interpret({ sheet: "x", data: [["id", "q1"], [1, 1], [2, 2]] })
  ok(small.respondents === 2, "tiny sheets don't crash")
}

console.log("\n8) Cuestionario Word (.docx) como libro de códigos")
{
  const d = readFileSync("test/fixtures/prueba-cuestionario.docx")
  const q = parseQuestionnaire(await readDocx(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer), "prueba-cuestionario.docx")
  const unit = (k: string) => q.units.find(u => u.key === k)
  ok(q.units.filter(u => u.kind === "numbered").length === 7, `7 numbered questions (got ${q.units.filter(u => u.kind === "numbered").length})`)
  ok(q.outlet === "El Sol de Prueba" && q.method === "Telefónica", `outlet and method from the introduction (got ${q.outlet}, ${q.method})`)
  ok(unit("1")?.open === true, "«(ANOTAR) ____» → open answer")
  ok(unit("2")?.options.map(o => o.label).join() === "Aprueba,Desaprueba,NS/NC", "options on one line, split by tabs")
  ok(unit("4")?.items.join() === "El gobernador,Los diputados locales,La policía estatal" && unit("4")?.options.length === 3, "battery from «a. …» lines + legend codes")
  ok(unit("6")?.items.length === 4 && unit("6")?.options[0].label === "Positiva", "battery listed with Word numbering and answer boxes")
  ok(unit("5")?.options.find(o => o.label === "Otro")?.code === "5" && unit("5")?.options.find(o => o.label === "NS/NC")?.code === "99", "legend «4=Otro» that repeats option 4 → 5; 99 stays 99")
  const careo = parseQuestionnaire([
    { text: "¿Por quién votaría? (5=Otro; 6=Ninguno; 7=NS/NC)", list: { id: "1", level: 0, n: 1 } },
    { text: "1. Ana, PAN" }, { text: "2. Luis, PT" }, { text: "3. Rosa, MC" }, { text: "4. Juan, Partido Verde" }, { text: "5. Pedro, Morena\tI___I" },
  ]).units[0]
  ok(careo.options.map(o => `${o.code}=${o.label.split(",")[0]}`).join() === "1=Ana,2=Luis,3=Rosa,4=Juan,5=Pedro,6=Otro,7=Ninguno,8=NS/NC", `legend block starting on an option moves as a block (got ${careo.options.map(o => o.code + "=" + o.label.split(",")[0]).join()})`)
  ok(unit("D")?.options.map(o => o.label).join() === "Masculino,Femenino" && unit("D")?.text === "Sexo", "«1) Masculino 2) Femenino» under D. SEXO")
  ok(unit("B")?.options[0].label === "Sí tiene" && !unit("B")?.text.startsWith("FILTRO"), "instructions (>>> CONTINUAR, FILTRO) stripped")
  ok(unit("E")?.options.length === 6 && unit("E")?.options[3].label === "Preparatoria", "two options per line in columns")

  const F = "prueba-BASE_TEL_SLP_SEP2026.xlsx"
  const sheets = read(F)
  const m = matchQuestionnaire(q, interpret(sheets[0], { fileName: F }))
  ok(m.rows.filter(r => r.columns.length).every(r => r.status !== "sin pareja") && m.rows.some(r => r.columns.join() === "P4A,P4B,P4C"), "every question paired; P4A–C as one battery")
  const r = importSurvey(sheets, {}, F, q)
  const b = (id: string) => r.poll?.sections.flatMap(s => s.blocks).find(x => x.id === id)
  const p2 = b("p2")
  ok(p2?.kind === "split" && p2.question.startsWith("¿Usted aprueba") && !p2.pending && p2.rows.map(x => `${x.label}:${x.tone}`).join() === "Aprueba:a,Desaprueba:b,NS/NC:neutral", "labels and wording from the questionnaire; NS/NC grey")
  const p6 = b("p6")
  ok(p6?.kind === "balance" && p6.rows.length === 4 && p6.posLabel === "Positiva", "positive/negative battery → diverging balance chart")
  const p4 = b("p4")
  ok(p4?.kind === "stack" && p4.rows[0].label === "El gobernador", "Mucho/Poco/Nada battery stays stacked, items named")
  const p5 = b("p5")
  ok(p5?.kind === "dist" && p5.rows.map(x => x.label).slice(-2).join() === "Otro,NS/NC", `candidates first, Otro and NS/NC last (got ${p5?.kind === "dist" ? p5.rows.map(x => x.label).join() : ""})`)
  ok(r.poll?.ficha.find(f => f.label === "Publicación")?.value?.startsWith("El Sol de Prueba"), "source outlet from the questionnaire")
  const prof = b("perfil")
  ok(prof?.kind === "profile" && prof.panels.find(p => p.title === "Sexo")?.rows[0].label === "Masculino", "SEXO labels from the questionnaire (not the INEGI guess)")
  ok(r.match?.matched === r.match?.total && r.issues.some(i => i.where === "Cuestionario"), "match reported")
  ok(r.poll!.sections.flatMap(s => s.blocks).every(b => !("pending" in b) || !b.pending), "no question left without wording")
}

console.log("\n9) Formulario: formato fijo, datos y ediciones")
{
  const other = [{ sheet: "Data", data: [["Country Name", "Country Code", "2020", "2021"], ["Mexico", "MEX", 126, 127], ["Brazil", "BRA", 213, 214]] }]
  ok(!looksLikePoll(other), "a general data table (World Bank style) is not accepted")
  const extra = interpret({ sheet: "x", data: [["FOLIO", "P1", "P2", "P3", "OBSERVACIONES", "POND"], [1, 1, 2, 1, "x", 1], [2, 2, 1, 2, "y", 1], [3, 1, 1, 2, "z", 1]] })
  ok(extra.columns.find(c => c.name === "OBSERVACIONES")?.role === "ignored", "a column outside the format is left out")
  ok(extra.columns.filter(c => c.role === "question").length === 3, "P1–P3 are questions by name")
  const F = "prueba-BASE_TEL_SLP_SEP2026.xlsx"
  const r = await load(F, {}, F)
  ok(r.fields["Estado"] === "San Luis Potosí" && r.fields["Método"] === "Telefónica" && r.fields["Tamaño de muestra"] === "300", `form starts prefilled from the file (got ${r.fields["Estado"]}, ${r.fields["Método"]}, ${r.fields["Tamaño de muestra"]})`)
  const typed = await load(F, { "Titular": "Titular escrito en el formulario", "Margen de error": "5.6" }, F)
  ok(typed.poll?.headline === "Titular escrito en el formulario" && typed.poll.ficha.find(f => f.label === "Margen de error")?.value === "±5.6%", "typed values win and are formatted")
  const edited = applyEdits(r.poll!, { p2: { question: "¿Aprueba al gobernador?", labels: { "Opción 1": "Aprueba" } }, p5: { hidden: true } })
  const e2 = edited.sections.flatMap(s => s.blocks).find(b => b.id === "p2")
  ok(e2?.question === "¿Aprueba al gobernador?" && e2.kind === "split" && e2.rows[0].label === "Aprueba", "question wording and answer name edited")
  ok(!edited.sections.flatMap(s => s.blocks).some(b => b.id === "p5"), "hidden question is not published")
  ok(blockLabels(r.poll!.sections.flatMap(s => s.blocks).find(b => b.id === "p4")!).includes("P4A"), "battery items are listed for renaming")
}

console.log("\n9b) Avisos del ponderador")
{
  const rows = [["FOLIO", "P1", "P2", "P3", "POND"], ...Array.from({ length: 40 }, (_, i) => [i + 1, (i % 3) + 1, (i % 2) + 1, (i % 4) + 1, i < 4 ? 0 : i < 8 ? 9 : 0.5])]
  const r = importSurvey([{ sheet: "Datos", data: rows }], { "Estado": "Sonora", "Fecha de publicación": "2026-09-01" }, "x.xlsx")
  ok(r.issues.some(i => i.where === "Ponderador" && /4 entrevistas tienen POND = 0/.test(i.message)), "interviews with weight 0 are reported in the form")
  ok(r.issues.some(i => i.where === "Ponderador" && /muestra efectiva/.test(i.message)), "very unequal weights are reported")
}

console.log("\n10) Plantillas descargables")
{
  const tpl = (f: string) => { const b = readFileSync(`src/assets/templates/${f}`); return readWorkbook(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, f) }
  const base = tpl("plantilla-base-de-entrevistas.xlsx")
  ok(looksLikePoll(base), "interview-base template is recognised")
  const rb = importSurvey(base, { "Estado": "San Luis Potosí", "Fecha de publicación": "2026-09-10" }, "plantilla-base-de-entrevistas.xlsx")
  const role = (n: string) => rb.reading?.columns.find(c => c.name === n)?.role
  ok(rb.poll && rb.stats.format === "datos" && rb.stats.respondents === 5, `imports its 5 example interviews (got ${rb.stats.respondents})`)
  ok(role("P1_COD") === "coded-open" && role("P3A") === "battery" && role("POND") === "weight" && role("E") === "demographic", "follows the fixed rules (P1_COD, P3A–C, POND, E)")
  ok(!base.some(s => s.data[0]?.some(h => /tel|correo|nombre/i.test(String(h)))), "no personal-data columns in the template")
  const res = importSurvey(tpl("plantilla-tabla-de-resultados.xlsx"), {}, "plantilla-tabla-de-resultados.xlsx")
  ok(res.poll && res.stats.format === "resultados" && res.stats.questions === 2, `results template imports (${res.stats.questions} questions)`)
}

console.log(failed ? `\n${failed} FAILED\n` : "\nAll import tests passed.\n")
process.exit(failed ? 1 : 0)
