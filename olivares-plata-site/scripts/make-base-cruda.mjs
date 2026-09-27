// Generates test/fixtures/prueba-BASE_TEL_SLP_SEP2026.xlsx: a synthetic raw base with the same shape as
// the real ones the firm receives (one sheet «Sheet1», numeric codes, no labels, no Ficha).
// It has every trap the interpreter must handle: FOLIO, a phone column, constant columns, Excel
// serial dates, municipalities, SEXO/EDAD, an open answer with broken accents next to its coded
// version, 99 = No sabe, two batteries, classification columns E/F after the last question, POND.
// Run: node scripts/make-base-cruda.mjs
import * as XLSX from "@e965/xlsx"
import { writeFileSync } from "node:fs"

let seed = 20260926
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
const pick = weights => { let x = rnd() * weights.reduce((a, b) => a + b, 0); for (let i = 0; i < weights.length; i++) { if ((x -= weights[i]) < 0) return i + 1 } return weights.length }
// UTF-8 text decoded as Latin-1, the way the real file arrived («esté» → «estÃ©»)
const mojibake = s => String.fromCharCode(...new TextEncoder().encode(s))

const MUN = ["SAN LUIS POTOSI", "SOLEDAD DE GRACIANO SANCHEZ", "CIUDAD VALLES", "RIOVERDE", "MATEHUALA", "TAMAZUNCHALE", "XILITLA", "EBANO"]
const OPEN = [
  [1, ["Inseguridad", "Inseguridad", "La inseguridad", "Delincuencia", "La delincuencia en las colonias"]],
  [2, ["El agua", "Falta de agua", "Agua", "La falta de agua potable en mi colonia"]],
  [3, ["Baches", "Los baches", "Baches y calles en mal estado"]],
  [4, ["Corrupción", "La corrupción", "Que el gobierno no esté haciendo nada"]],
  [5, ["Salud", "Falta de medicamentos", "Salud"]],
  [99, ["No sé", "No sabe", "Ninguno"]],
]
const head = ["FOLIO", "TELEFONO", "TIPO", "FECHA", "MUNICIPIO", "FILTRO", "SEXO", "EDAD", "P1", "P1_COD", "P2", "P3", "P4A", "P4B", "P4C", "P5", "P6A", "P6B", "P6C", "P6D", "P7", "E", "F", "POND"]
const rows = [head]
for (let i = 1; i <= 300; i++) {
  const [code, texts] = OPEN[pick([52, 12, 6, 10, 5, 15]) - 1]
  const t = texts[Math.floor(rnd() * texts.length)]
  rows.push([
    i, 4440000000 + Math.floor(rnd() * 9999999), 1, 46267 + Math.floor(rnd() * 3), MUN[pick([30, 12, 12, 8, 8, 6, 4, 4]) - 1], 1,
    pick([48, 52]), 18 + Math.floor(rnd() * 67),
    rnd() < 0.3 ? mojibake(t) : t, code,
    pick([45, 35, 20]), pick([10, 25, 35, 30]),
    pick([60, 30, 10]), pick([30, 60, 10]), pick([20, 65, 15]),
    rnd() < 0.08 ? 99 : pick([20, 30, 25, 15, 10]),
    pick([25, 35, 40]), pick([10, 15, 75]), pick([8, 12, 80]), pick([30, 30, 40]),
    pick([35, 57, 8]),
    pick([5, 10, 25, 30, 20, 10]), pick([30, 20, 20, 15, 15]),
    Math.round((0.4 + rnd() * 1.8) * 1e6) / 1e6,
  ])
}
const wb = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1")
writeFileSync("test/fixtures/prueba-BASE_TEL_SLP_SEP2026.xlsx", XLSX.write(wb, { type: "buffer", bookType: "xlsx" }))
console.log("test/fixtures/prueba-BASE_TEL_SLP_SEP2026.xlsx", rows.length - 1, "rows")
