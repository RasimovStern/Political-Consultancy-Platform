/**
 * "Libro para completar": the uploaded base plus the sheets that make the charts exact.
 * Everything the interpreter already knows is prefilled (ficha hints, sections, types,
 * every code with its count, labels deduced so far). Staff type the question wording and the
 * answer labels, upload it again, and the page loses its «Opción 1» and «texto pendiente» tags.
 * Personal-data columns are left out of the copy.
 */
import type { Cell, SheetIn } from "@/lib/survey-import"
import type { Reading } from "@/lib/survey-interpreter"

export type Aoa = Cell[][]

const TYPE_OF: Partial<Record<string, string>> = { "coded-open": "abierta", demographic: "perfil", battery: "batería" }

export function buildCompletionBook(reading: Reading, datos: SheetIn): { sheet: string; rows: Aoa }[] {
  const hint = (f: string) => reading.hints.find(h => h.field === f)?.value ?? ""
  const month = hint("Mes")
  const ficha: Aoa = [
    ["Campo", "Valor", "Nota"],
    ["Estado", hint("Estado"), "Obligatorio."],
    ["Tema", "", "Electoral · Aprobación · Agenda pública"],
    ["Fecha de publicación", reading.fieldwork?.to ?? (month ? `${month}-01` : ""), "Obligatorio. AAAA-MM-DD. Cámbiela por la fecha real de publicación."],
    ["Titular", "", "La frase principal que aparece arriba de las gráficas."],
    ["Fuente", "Olivares Plata Consultores", ""],
    ["Fecha de levantamiento", hint("Fecha de levantamiento"), ""],
    ["Población objetivo", "", "Ej. Personas de 18 años o más con teléfono en el estado."],
    ["Tamaño de muestra", reading.respondents, ""],
    ["Margen de error", "", "Ej. 4.9 o 4.9%"],
    ["Nivel de confianza", "", "Ej. 95%"],
    ["Método", hint("Método"), ""],
    ["Patrocinador", "", ""],
    ["Registro ante autoridad electoral", "", ""],
  ]

  const preguntas: Aoa = [["Columna", "Pregunta", "Sección", "Tipo"]]
  const doneStems = new Set<string>()
  for (const c of reading.columns) {
    if (!["question", "coded-open", "battery", "demographic"].includes(c.role)) continue
    if (c.role === "battery" && c.battery && !doneStems.has(c.battery)) {
      doneStems.add(c.battery)
      preguntas.push([c.battery, "", c.section ?? "Resultados", "batería"])   // the battery's shared question
    }
    preguntas.push([c.name, c.question ?? "", c.role === "demographic" ? "Perfil de la muestra" : c.section ?? "Resultados", c.type ?? TYPE_OF[c.role] ?? ""])
  }

  const etiquetas: Aoa = [["Columna", "Código", "Etiqueta", "Entrevistas"]]
  for (const c of reading.columns) {
    if (!c.codes || !["question", "coded-open", "battery", "demographic"].includes(c.role)) continue
    c.codes.forEach((k, i) => etiquetas.push([i === 0 ? c.name : "", isFinite(+k.code) ? +k.code : k.code, k.label ?? (k.missing ? "No sabe / No contesta" : ""), k.n]))
  }

  const keep = reading.columns.filter(c => c.role !== "pii").map(c => c.index)
  const data: Aoa = datos.data.map(r => keep.map(i => r[i] ?? null))

  const instrucciones: Aoa = [
    ["Libro para completar · Olivares Plata"],
    [""],
    ["El sitio ya entendió la estructura de la base. Para que las gráficas digan lo que significa cada código:"],
    ["1. «Preguntas»: escriba el texto de cada pregunta. Para una batería, el texto común va en la fila de la batería (p. ej. P5) y cada reactivo en su fila."],
    ["2. «Etiquetas»: escriba qué significa cada código (1 = Aprueba, 2 = Desaprueba…). Las etiquetas ya escritas se dedujeron del archivo: revíselas."],
    ["3. «Ficha»: complete titular, margen de error y fecha de publicación."],
    ["4. Guarde y súbalo de nuevo en /admin."],
    [""],
    ["Tipo (opcional): partidos · dividido · escala · abierta · ranking · batería · perfil · omitir"],
    ["Las columnas con datos personales (teléfonos, nombres, correos) se quitaron de esta copia."],
  ]
  return [
    { sheet: "Instrucciones", rows: instrucciones },
    { sheet: "Ficha", rows: ficha },
    { sheet: "Preguntas", rows: preguntas },
    { sheet: "Etiquetas", rows: etiquetas },
    { sheet: "Datos", rows: data },
  ]
}
