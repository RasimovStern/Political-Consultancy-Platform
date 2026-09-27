# Importar encuestas (/admin)

Staff open **Administración** (top menu; on a phone ☰ → Equipo → Administración), drop a survey file, complete a form, and get the charts. Everything runs in the browser: files are never uploaded, and the site calls no outside service.

## Accepted formats (fixed rules, nothing guessed)

Only these two formats are accepted. Any other file is refused with a message that points to the templates.

### A. Base de entrevistas: one row per interview
Example: `BASE_TEL_SLP_SEP2026.xlsx` (template: `src/assets/templates/plantilla-encuesta-microdatos.xlsx`). Every column's role comes from its **name**:

| Column | Role |
|---|---|
| `P1`, `P2`, `Q3`, `PREG4` | question (codes counted, weighted) |
| `P4A`, `P4B`, `P4C` | items of question P4, one grouped chart |
| `P1_COD` | coded version of the open answer `P1` (P1 holds the text; quotes are shown) |
| `POND`, `PONDERADOR`, `PESO`, `FACTOR` | weight |
| `FOLIO`, `ID` | interview id, not charted |
| `TELEFONO`, `CELULAR`, `NOMBRE`, `CORREO` | personal data: never used or published, with a warning |
| `FECHA` | fieldwork date (the form's «Fecha de levantamiento») |
| `TIPO`, `FILTRO`, `ESTATUS` | control columns, not charted |
| `MUNICIPIO`, `SEXO`, `EDAD`, `ESCOLARIDAD`, and letter columns after the last question (`E`, `F`…) | «Perfil de la muestra» |
| columns listed in a «Preguntas» sheet (Columna, Pregunta, Sección, Tipo) | question, with that wording |
| anything else | left out |

- **Missing codes:** codes 98/99/999 next to regular codes are «No sabe / No contesta» (grey, last).
- **Sex codes:** `SEXO` 1/2 is read as Hombre/Mujer.
- **Unlabelled codes:** codes without a label read «Opción N» until they are named in the form or by the questionnaire.
- **File name:** the name gives the state, month and method (`SLP`, `SEP2026`, `TEL`).

### B. Tabla de resultados: percentages already calculated
Template: `src/assets/templates/plantilla-encuesta-resultados.xlsx`. It has a header row with **Pregunta**, **Opción** and **%**, one row per answer. Optional columns are Sección, ID, Tipo, Panel, Base, Partido, Positiva, Negativa and NS/NC. A «Ficha» sheet (Campo | Valor) is optional too, because the form covers it.

## The form

1. **Datos de la encuesta:**
   - **Prefilled:** the form starts from the file (Ficha sheet, file name, number of rows, FECHA).
   - **Required:** Estado and Fecha de publicación.
   - **Formatting:** the margin of error is shown as ±x% and the sample size as «n entrevistas».
2. **Preguntas:** every chart is listed. Untick one to leave it out, edit its wording, and rename its answers. The edits are applied by `src/lib/poll-edits.ts`.
3. **Vista previa:** the public page, updated as you type.
4. **Save or publish:**
   - «Guardar borrador y ver en Encuestas» saves the poll in this browser.
   - «Descargar JSON para publicar» gives the developer the file to add to `src/content/`.

## Word questionnaire (.docx)
The questionnaire is optional. When present, question N pairs with `PN`, lettered items with `PNA…`, and lettered questions (D. SEXO) with the column of the same name. It supplies the wording and the answer labels. Anything typed in the form wins over it.

## Size
Files are limited to 70 MB and are read in a Web Worker. A large Excel file is slow, so save it as CSV (UTF-8 or Windows-1252; the separator is detected automatically).

## Code
| File | What it does |
|---|---|
| `src/lib/survey-interpreter.ts` | column rules for the interview base |
| `src/lib/survey-import.ts` | both formats → poll + issues + form fields |
| `src/lib/questionnaire.ts`, `src/lib/docx.ts` | Word questionnaire |
| `src/lib/poll-edits.ts` | the form's question edits |
| `src/pages/admin.tsx` | the page |
| `test/import.test.ts` | tests (`npm test`) |
