# Importar encuestas desde Excel (/admin)

**Where to find it:**
- **Desktop:** the top menu has **🔒 Administración** between Nosotros and Contactar.
- **Phone:** tap ☰, then **Equipo → Administración · subir encuesta (Excel)**.
- **Also:** the "Subir encuesta desde Excel (equipo)" link above the poll list on Encuestas, and the footer link.

Staff upload an `.xlsx` at **/admin**. The site reads it **in the browser** (nothing is uploaded to a server), checks it, draws the charts and shows a preview identical to the public page.

## Size limit
**70 MB** for any file. Files are parsed in a Web Worker, so the page stays responsive and shows a seconds counter while reading.
- **CSV** uses a dedicated parser. A 66 MB file (485,772 interviews) reads in about 1 s, using about 330 MB of memory.
- **Excel** uses SheetJS. A 21 MB .xlsx (400,000 rows) takes about 20 s and about 770 MB. A 70 MB .xlsx can need more than a minute and several GB, so the page warns above 30 MB. If the browser runs out of memory, it recommends saving as CSV.

## File types
**.xlsx, .xls (Excel 97–2003) and .csv** are all read by SheetJS CE 0.20.3 (npm `@e965/xlsx`; the old `xlsx@0.18.5` has known vulnerabilities).
- **CSV:** the separator (`,` `;` or tab) is detected automatically, and so is the encoding (UTF-8 or Windows-1252, which is what Excel in Spanish saves). A CSV has no sheets, so for a poll the page asks for **Estado** and **Fecha de publicación** in a small form. The same form appears for an Excel file with no «Ficha» sheet.

## Understanding the file first (src/lib/dataset-schema.ts)
Before drawing anything, the page reads each column's **name** (Spanish, English or German), its **values** and the **party register**, and gives every column a role:
- **Descriptive:** code/identifier, name (the unit), region, year, date, category (e.g. election type)
- **Counts:** electorate (lista nominal), voters, valid votes, turnout
- **Party data:** vote share, vote count or seats per party; "Otros"
- **Ignored:** quality-control columns (e.g. `replaced_0_with_na_*`, any 0/1 column, imputed/flag), empty columns

It then says what one row is (for example "one municipality in one election") and summarises the file. **«Cómo se entendió cada columna»** lists every column with its role and the reason, and the role can be changed by hand.

**Election files** (at least two party columns) open the **election explorer**:
- **Resultado:** one unit in one election. Party bars in party colours, turnout, and seats when present.
- **Evolución:** one unit over time, up to 6 parties.
- **Ranking:** the units with the highest vote for a party in a year. Filters for region and minimum electorate, so tiny villages don't top the list.
- **Total:** the sum of all units, or of one region, in a year, weighted by valid votes (or voters, or electorate). The note explains systems where each voter casts several votes.

If the file has several election types, a filter is shown (e.g. Kommunalwahlen / Kreiswahlen). Parties given as **vote counts** (typical INE/OPLE files) are converted to % of valid votes, or % of the party total when there's no valid-votes column. Null votes are never shown as a party.

## Party register (src/content/parties.ts)
- **Built-in:** names, abbreviations, spelling variants and colours following Wikipedia's party-colour conventions.
  - Mexico, in the site's own palette: PAN, PRI, PRD, PVEM, PT, MC, Morena, PES, NA, independents
  - Germany: CDU/CSU, SPD, Grüne, FDP, Linke/PDS, AfD, BSW, Freie Wähler, Piraten, Die PARTEI, NPD, ÖDP, SSW
  - The main parties of Spain, the US, the UK, France, Brazil, Argentina, Colombia and Chile
  - Generic groups: Otros, Ninguno, No sabe, Nulos
- **Column wrappers:** prefixes and suffixes like `seats_`, `votes_`, `pct_` and `_votos` are understood (seats_spd → SPD, seats).
- **Live Wikidata lookup:** proportion columns the register doesn't recognise get a «buscar en Wikidata» button. It queries Wikidata (the database behind Wikipedia) from the visitor's browser for a political party with that name or short name, with its official colour, short name and country. Results are cached in that browser. It needs internet access, so it doesn't work in the sandboxed preview.

## Notas de prensa y entrevistas (Administración › «Agregar nota de prensa»)
Paste the link of an article or interview, e.g. an O Globo or El Universal story, or a YouTube video. The site fills in the card by itself, AtlasIntel-style:
- thumbnail image
- headline
- short summary (up to ~280 characters; the card shows 3 lines)
- outlet, with its logo
- country, with its flag
- publication date and author

Pasting a link starts the lookup immediately. Tracking parameters (utm_*, fbclid…) are removed. Every field stays editable, including uploading your own image.

- **How it reads the page:**
  1. The site's own endpoint `/api/preview` (`server/fetch-preview.ts`) downloads the page's head and reads its Open Graph, Twitter-card and JSON-LD (NewsArticle) tags, the same data WhatsApp and Facebook use for link previews.
     - It's deployed automatically from `api/preview.ts` (Vercel) or `netlify/functions/preview.mts` (Netlify), and `npm run dev` serves it too.
     - Safety: only public http(s) links (no localhost or private networks, and redirects are re-checked), at most 1.5 MB, 8 s, and HTML only.
     - Results are cached for 24 h at the host and 7 days in the browser.
  2. If there's no endpoint (static hosting only): Microlink's public API, free tier of about 50 links/day.
  3. YouTube: the thumbnail and title come without a server.
  4. If all else fails: the outlet and country are recognised from the domain (a list of about 45 Mexican, Brazilian and international outlets, plus the country TLD), and the admin types the headline and summary.
- **Summary of the article: written by Claude, in Spanish.** The endpoint reads the article body. It uses the JSON-LD `articleBody` or the page's article container, and drops menus, captions, «Leia também», ads, newsletter boxes and footers. Claude (Anthropic API) then writes 1–2 sentences in Mexican Spanish, even for Portuguese or English articles, using only facts in the text. The prompt is in `src/lib/summary-prompt.ts`.
  - **Setup:** add `ANTHROPIC_API_KEY` in the host's environment variables (`.env.example`). `ANTHROPIC_MODEL` changes the model (default `claude-haiku-4-5`). The key stays on the server.
  - **Pasted text:** for pages the server can't open, the admin pastes the article text and `POST /api/summarize` has Claude summarise it. A key-sentence summary appears instantly and is replaced by Claude's a second later.
  - **In the claude.ai preview**, which has no server, the page asks Claude through the viewer's own account (the artifact `sample` capability, with a consent prompt the first time).
  - **Fallback:** if Claude isn't configured or doesn't answer, the key-sentence summary (`src/lib/article-text.ts`, no AI, original language) is used and the form says why.
  - **Cost control:** each summary is one small API call; results are cached 24 h at the host per link. `server/guard.ts` refuses AI requests from other websites and caps each visitor at `AI_MAX_PER_HOUR` (default 60) per server instance. **Before launch, protect `/admin` and `/api/*` with the host's access control** (Netlify password protection, Vercel protection or Cloudflare Access), so only staff can spend API credit.
  - **In the admin form:** the «Resumen con IA (Claude)» button and «Descripción del medio» (the outlet's own teaser) switch between the two; the text stays editable; a summary the admin edited is never replaced.
  - **Fallbacks for title and image:** if the page has no preview tags, the title comes from the page's `<h1>` (also when `<title>` is generic, e.g. «Inicio»), and the thumbnail from the first large photo in the article.
  - **Tests:** `test/ai.test.ts` (14 checks: endpoint, key handling, guard, rate limit, fallbacks) and `test/summary.test.ts` (20 checks).
- **Automatic on paste or typing:** pasting a link starts the lookup at once, and typing one starts it after a short pause. The headline, image and summary fill themselves in.
- **Edits are kept:**
  - Fields the admin changes are marked «Editado» and are never overwritten by «Volver a leer». «Usar el automático» brings the generated value back.
  - Reopening a saved note with «Editar» treats all its text as the admin's own.
  - The unfinished form is kept in the browser, so a reload or a closed tab doesn't lose it.
  - Pasting a different link starts a fresh form.
- **When the page can't be opened** (paywall, a site blocking bots, the offline preview):
  - The headline and date are deduced from the link. For example `…/brasileira-atlasintel-lidera-ranking….ghtml` gives «Brasileira atlasintel lidera ranking…»; accents are missing, so it's flagged for review.
  - The admin can paste the article's text (Ctrl+A, Ctrl+C on the article page). The summary is then generated in the browser, and the real headline is picked from the pasted text.
  - An image can be pasted with Ctrl+V anywhere in the form, or uploaded.
- **Headline capitals** (`src/lib/title-case.ts`): headlines guessed from a link, and headlines published in ALL CAPS, are put in sentence case. Names, parties, Mexican states, countries and acronyms keep their capitals (AtlasIntel, Nate Silver, PAN, Estado de México, EE. UU.), and common accents are restored (según, elección, eleição, São Paulo). Words written with capitals in the article's own text are learned too. The outlet's own mixed-case headlines are never changed. «Aa Corregir mayúsculas» applies the same fix to a headline typed by hand.
- **When the page can't be opened**, a yellow «Siguiente paso» box appears under the link, with «Abra la nota» and a large paste area. The picture guide is the artifact «Press Notes Guide».
- **Where it shows:** Medios › Artículos / Entrevistas (videos go to Entrevistas automatically) and an «En los medios» section on Inicio with the two most recent items.
- **Publishing:** like survey drafts, saved notes are only visible in that browser (tagged «Borrador»). «Descargar JSON para publicar» gives the web team the items to paste into `src/content/press.ts` (`PRESS`).
- **Images** are loaded from the outlet's own server (hotlinked, with no referrer). If an outlet later removes the image, the card shows the outlet's name on a navy background instead.
- **Tests:** `npm run test:press` (34 cases: the O Globo example, pages with only `<title>`, JSON-LD only, entities, URL cleaning, the private-network guard, the fallback chain).

## Wikipedia / Wikidata (src/lib/wikipedia.ts)
The site fetches public information live from the visitor's browser. Both APIs allow this, and it needs no key and no server.
- **Places** (municipality, state, country):
  - from Wikidata: population with its year (the latest dated value), area in km², density, where it is, head of government, website
  - from Wikipedia: summary text and image
  - German municipalities are matched exactly by their official code (AGS → Wikidata P439); others by name plus country
- **Parties:** founding date, ideology, leadership, country, website, summary and logo image. Registry parties are found by name; Wikidata-sourced ones by their id.
- **Where it shows:**
  - election explorer: the selected municipality's card, and each party's card when its chip is clicked
  - public poll pages: a «Sobre <estado>» box
  - admin: a free-search «Consultar Wikipedia» tool
- **Caching and failure:** results are cached in the browser for 30 days. If Wikipedia can't be reached (offline, or the preview sandbox), public cards hide themselves and admin shows a short message.
- **Credits:** every card shows «Datos: Wikidata (CC0) · Texto: Wikipedia (CC BY-SA 4.0)» with a link to the article.
- **Hosting note:** if the host sets a Content-Security-Policy, allow `connect-src https://www.wikidata.org https://query.wikidata.org https://*.wikipedia.org` and `img-src https://upload.wikimedia.org`.
- **Tests:** `npm run test:wiki` runs 13 cases with recorded API response shapes. The live APIs can't be reached from the build sandbox.

## Raw interview bases: the interpreter (src/lib/survey-interpreter.ts)
Bases usually arrive as the field team saves them, like `BASE_TEL_SLP_SEP2026.xlsx`: one sheet called «Sheet1», one row per interview, answers as numeric codes, no labels, no Ficha. The site no longer needs the template for these. It **reads the file first, then decides what to draw**.

**What it recognises** (from column names, value patterns and the file name):
| Found | Example | What happens |
|---|---|---|
| Interview ID | `FOLIO` | ignored |
| Personal data | `TELEFONO`, names, e-mails | never used or published; a warning asks to delete it (LFPDPPP) |
| Weight | `POND`, `PESO`, `FACTOR` | weighted %; warns about zero weights and a low effective sample (Kish) |
| Fieldwork date | `FECHA` (Excel serial numbers) | «Fecha de levantamiento: 2 al 4 de septiembre de 2026» |
| Constants | `TIPO`, `FILTRO` (same value in every row) | ignored |
| Geography | `MUNICIPIO` | sample profile + «36 municipios» |
| Age in years | `EDAD` | profile, grouped 18–29 / 30–44 / 45–59 / 60+ |
| Classification | `SEXO`, `ESCOLARIDAD`…, and short columns after the last question (`E`, `F`, `G`) | «Perfil de la muestra», never mixed with results |
| Open answer + coded version | `P1` + `P1_COD` | ranking by size; codes named after the verbatims; a few real quotes |
| Battery | `P5A`–`P5D` | one stacked 100% chart, one row per item |
| Missing codes | `98`, `99` next to 1–8 | «No sabe / No contesta», grey, last |
| File name | `TEL` · `SLP` · `SEP2026` | method, state and month for the Ficha |
| Broken accents | `estÃ©` | repaired to `esté` |

**Chart choice after reading:** ≤ 3 answers → split bar (navy / gold / sky; never two answers in one colour) · battery → stacked rows · coded open answer → ranking, leader gold · labelled parties → party bars · labelled scale (muy/algo/poco…) → questionnaire order · codes without labels → questionnaire order, all navy (no «winner»). Charts show whole numbers, as the press prints them; «Ver tabla» keeps the decimal.

**«Cómo se entendió el archivo»** (admin) shows a one-line summary, every column grouped by role, the **assumptions to confirm** (e.g. SEXO 1 = Hombre by INEGI convention, labels deduced from verbatims) and **what's missing** to publish.

**Making it exact: «Descargar libro para completar».** It downloads the same base (without personal data) plus Ficha, Preguntas and Etiquetas sheets **prefilled with everything already understood**. Staff type the question wording and the answer labels (1 = Aprueba…) and upload it again: the «Opción 1» and «texto de la pregunta pendiente» tags disappear. An **Etiquetas** sheet (Columna · Código · Etiqueta) is accepted in any microdata file. New «Tipo» values: `escala`, `abierta`, `batería`, `perfil`, `omitir`.

**Tests:** `test/import.test.ts` sections 11–13 run on `test/fixtures/prueba-BASE_TEL_SLP_SEP2026.xlsx`, a synthetic base with the same shape and traps as the real one (`node scripts/make-base-cruda.mjs` regenerates it). Real bases stay out of the repository: they contain respondents' phone numbers.

## Word questionnaires (.docx) (src/lib/docx.ts, src/lib/questionnaire.ts)
Drop the questionnaire with the base (or before, or after). It is the base's codebook.
- **Reading:** word/document.xml is unzipped in the browser (DecompressionStream, no library). Questions are the paragraphs of the Word list that asks things («¿…?»); the number Word shows is the question number. Options «1. Aprueba 2. Desaprueba» (several per line, tabs or columns), legend codes «(8=Otro; 9=No sabe)», batteries as «a. …» lines or a Word list whose lines have their own answer box, unnumbered option lists (numbered 1, 2, 3…), open questions («ANOTAR»), lettered questions (B. FILTRO, D. SEXO, E–G). Instructions in capitals are removed. The introduction gives the outlet («para el periódico LA CRÓNICA») and the header the method.
- **Pairing:** question *n* ↔ column group P*n* (a battery or an open+coded pair counts as one); by order when the base doesn't use P-numbers. Lettered questions ↔ the column with that name (or SEXO/FILTRO/EDAD by topic). Consecutive questions with the same wording become careos.
- **Checks:** battery size vs columns; data codes vs questionnaire codes; a legend code that repeats an option number moves to the next free number; specials the base numbered right after the options (data 1–6 for 3 options + Otro/Ninguno/NS) are renumbered to match. Every change is reported in the «Cuestionario» table.
- **Effect:** labels and wording override the guesses; sheets typed by staff (Etiquetas, Preguntas) still win over the questionnaire. Sections come from the wording (Agenda pública, Gobierno y evaluación, Preferencia electoral, Imagen de personajes).

## Statistics in every explorer (src/lib/stats.ts)
- **Series:** first/last, total change (points for % units), CAGR, min/max with column, mean, median, standard deviation, least-squares trend and R², largest rise/fall, coverage, plus a written reading.
- **Cross-section:** n, mean, median, Q1–Q3, extremes, sum, top-10 share; rank, percentile and ratio to the median for highlighted rows.
- **Indicator tables** (one country, many indicators, e.g. API_MEX): rows are indicators with unit (from the name), topic (from the World Bank code) and definition (metadata sheet). Views: Indicador and Panorama; no ranking across units.
- **Elections:** winner and margin, effective number of parties (Laakso–Taagepera), turnout rank among the same election, swing since the previous election, wins per party, median share where the party ran. Turnout 0–1.5 is read as a proportion; union columns (CDU/CSU) hide their parts (CDU, CSU) in results.
- **«Cómo se entendió el archivo»** (src/components/table-reading.tsx) for data and election files, like the survey reading.

## Spanish headlines for press notes
Claude answers `{"titular", "resumen"}` (src/lib/summary-prompt.ts): the Spanish headline goes on the card, the outlet's headline stays available («Titular del medio»). Same for pasted text (`POST /api/summarize` returns `title`) and in the claude.ai preview (`sample`). Edited fields are never overwritten.

## General data tables (World Bank, INEGI, CONAPO…)
If a file isn't a poll template, the page looks for a data table:
- the header row, even under metadata lines like «Data Source»
- the label and code columns
- numeric columns, with years meaning a time series
It then offers:
- **Evolución:** a line chart of up to 6 series, with a year range, hover values and a table view
- **Ranking:** the top 10–30 for any year, with Mexico highlighted

Regions and groups (World, Latin America…) are recognised from a «Metadata - Countries» sheet and left out of the ranking unless «Incluir agregados» is ticked. **Negative values** (net migration, balances, change) work too:
- the line chart's scale runs below zero, with a marked zero line
- the ranking draws bars left or right from zero, and has a **Mayores / Menores** switch
- numbers use a true minus sign (−108,037)

«Copiar gráfica (JSON)» gives a chart block (`line` / `values`) that can be added to a poll page as context.

## Two accepted poll formats
Templates live in `src/assets/templates/`, and the admin page offers them for download.

**A. Resultados agregados** (`plantilla-encuesta-resultados.xlsx`): one row per answer option.
| Column | Meaning |
|---|---|
| Sección | group heading on the page (carried down until it changes) |
| ID | short id per question (used for links) |
| Pregunta | question text, **only on the first row** of each question |
| Tipo | optional: `partidos`, `rechazo`, `careos`, `ranking`, `opinión`, `dividido`. Empty = automatic |
| Panel / Base | for careos or subgroups (`Careo 1` / `Solo morenistas`, `26% de la muestra`) |
| Opción | answer label |
| Partido | PAN, PRI, PVEM, PT, MC, Morena, Otro, Ninguno, No sabe (gives the bar its colour) |
| % | number (32) or an Excel percentage (32%). Both work |
| Positiva / Negativa / Ns/Nc | only for opinion-of-people questions |

**B. Microdatos** (`plantilla-encuesta-microdatos.xlsx`, or any raw base: see «Raw interview bases» above): sheet **Datos**, one row per interview, with an optional **Ponderador** column. The site computes the weighted %. An optional **Preguntas** sheet (Columna · Pregunta · Sección · Tipo) says which columns to chart. Without it, every column with 2–15 distinct answers is charted, except ids, weights and similar.

Both formats need a **Ficha** sheet (Campo | Valor). **Estado** and **Fecha de publicación** are required.

## Automatic chart choice
opinion columns → diverging balance · several panels with parties → careos · several panels → ranking · ≥ 2 parties → party bars in ballot order · ≤ 3 options → 100% split bar · otherwise ranking. The **Tipo** column overrides this.

## Checks
- **Errors (block import):** missing Ficha, Estado or date; no Resultados/Datos sheet; text where a number should be; an option before any question; a file that can't be read.
- **Warnings (import allowed):** a question that doesn't add up to ~100% (a split question is then shown as "Cifra por confirmar", not drawn); an unknown party; empty ficha fields; sample size that doesn't match the number of rows; invalid weights.

## Publishing (for now)
"Guardar borrador" keeps the poll in **this browser only**, and it shows in Encuestas tagged *Borrador*. To publish, export the JSON and add it to `src/content/` (a one-line import in `polls.ts`). Automatic publishing needs a CMS or a small backend. That's the next step, if wanted.

## Security
/admin has no login yet. Before launch, protect it at the host (Netlify password, Cloudflare Access or similar). It can't publish or change anything by itself.

## Tests
`npm run test:import` checks 65 cases against `test/fixtures/`: the Sonora poll as .xlsx, .xls and a Latin-1 «;» CSV, 1,200 synthetic interviews, a deliberately broken file, the World Bank population and net-migration .xls files, a UTF-8 data CSV, the GERDA German municipal elections file (98,330 rows) and a synthetic Mexican vote-count file. `python3 scripts/make-xlsx.py` regenerates the templates and fixtures.
