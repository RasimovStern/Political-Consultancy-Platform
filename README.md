# Website_Practice: Olivares Plata

Rebuild of the website for **Olivares Plata y Consultores**, a political consultancy in Mexico (*política | opinión pública | comunicación*). The site publishes their state polls, presents their practices and links the press that cites them. Staff can also turn their survey files (Excel/CSV, plus the Word questionnaire) into publishable charts through a form, without a developer.

The project lives in [`olivares-plata-site/`](olivares-plata-site/). The site is in Spanish (Mexico).

- **Stack:** Vite 8, React 19, TypeScript, Tailwind CSS v4 and React Router 7, with the shadcn/ui folder structure (`src/components/ui`).
- **Libraries:** framer-motion, GSAP, recharts, SheetJS (`@e965/xlsx`) and the two fonts, bundled with Fontsource.
- **No outside services:** the site makes no API calls (no AI, Wikipedia, link lookups, maps or Google Fonts) and needs no keys. Everything runs in the browser.

---

## Quick start

```bash
cd olivares-plata-site
npm install
npm run dev            # http://localhost:5173
npm run build          # production build → dist/
npm run build:preview  # one self-contained HTML file → dist-preview/olivares-plata.html
npm test               # importer tests
npm run lint           # oxlint
```

`dist/` has two pages: the public site (`index.html`) and Administración (`admin/index.html`). `npm run build:preview` produces a single HTML file with hash routing, useful for sharing a private preview without hosting.

## Deploy (Netlify)

The repository is ready for Netlify: `netlify.toml` (repo root) sets the build, the fallback for direct links, and the `/admin/` page.

1. In Netlify: **Add new site → Import an existing project → GitHub → `RasimovStern/Website_Practice`**, branch `main`. The build settings come from `netlify.toml` (base `olivares-plata-site`, command `npm run build`, publish `dist`).
2. **Site configuration → Environment variables:** add `ADMIN_PASSWORD` (required) and optionally `ADMIN_USER` (default `equipo`).
3. Deploy, then open `https://<your-site>.netlify.app/admin/`. The browser asks for the user and password.

How the password works:
- **Its own page.** Administración is a separate page (`admin/index.html`) and every link to it loads it from the server, so the password can't be skipped from inside the site. The public pages don't contain the Admin code.
- **The check.** `olivares-plata-site/netlify/edge-functions/admin-auth.ts` checks the password. It's the site's only server-side code, and it calls no outside service.
- **Missing password.** If `ADMIN_PASSWORD` is not set, `/admin/` stays closed (error 503).
- **Nothing to leak.** The Admin page's script file is not secret: it holds no data, and drafts live only in each person's browser.


---

## Pages

| Route | Page | What it does |
|---|---|---|
| `/` | Inicio | Parallax hero, recent polls, the three practices, contact band |
| `/encuestas` | Encuestas | Poll archive with search and filters by topic, state and year. Published polls come first; announced ones show as «En preparación» and are not links |
| `/encuestas/:slug` | Poll detail | Charts per question, ficha técnica, «Cómo citar», source per chart, «Ver tabla» for every chart |
| `/practicas` | Prácticas | The three practices (Encuestas, Estrategia política, Comunicación) with eight custom icons, then a featured section built from the published Sonora poll |
| `/medios/articulos`, `/medios/entrevistas` | Medios | Press that cites the firm; items are added from `/admin` |
| `/nosotros` | Nosotros | Firm description; team placeholders pending from the client |
| `/contacto` | Contacto | Contact form (no address, phone, email or map, by the client's decision) |
| `/admin/` | Administración | Password-protected page: upload a poll in one of the two fixed formats and complete its form; add press notes by hand |

---

## What has been built

### 1. Design system and site frame
- Brand tokens in `src/index.css`:
  - **Colours:** night `#060A26`, navy `#2E3A9C`, gold `#F2CF3A`, signal `#EE9336` and sky `#8EC5EA`.
  - **Corners and fonts:** sharp 2px corners, Schibsted Grotesk for text and IBM Plex Mono for data.
  - **Party colours:** fixed by convention and used only on party or candidate questions.
- Navigation menu with rich dropdowns, a phone sheet, and a state that changes on scroll.
- A compact hero on every inner page.
- Motion respects the "reduce motion" setting throughout.
- Product and design context is recorded in `PRODUCT.md` and `SHAPE.md`.

### 2. Poll upload form (`/admin`)
- **Two fixed formats, nothing guessed.** Every column's role comes from its name, following the team's recurring files:
  - **Base de entrevistas** (like `BASE_TEL_SLP_SEP2026.xlsx`): one row per interview. `P1`, `P2`… are questions, `P4A`/`P4B` items of one question, `P1_COD` coded open answers, `POND` the weight, and `SEXO`/`EDAD`/`MUNICIPIO` plus trailing letter columns the sample profile. The site computes weighted percentages.
  - **Tabla de resultados:** percentages already calculated (Pregunta, Opción, %).
  - Any other file is refused with a message.
- **The form:**
  - «Datos de la encuesta» is prefilled from the file (state, month and method from the name, sample size, fieldwork dates);
  - «Preguntas» lets staff hide a question, rewrite its wording and name its answers;
  - the public page is previewed live;
  - save as a draft or download the JSON to publish.
- **Word questionnaire (.docx), optional:** supplies question wording and answer labels.
- Reads `.xlsx`, `.xls` and `.csv` up to 70 MB in a Web Worker. Templates for both formats, a staff manual (`docs/manual.html`) and [`ADMIN-IMPORT.md`](olivares-plata-site/ADMIN-IMPORT.md).

### 3. Press (Medios)
- A plain form: type, headline, outlet, date, link to the original, summary, and an uploaded image, with a live card preview. Nothing is fetched from the web.

### 4. Prácticas page
- **Custom icons:** eight practice icons drawn for the firm (`src/components/practice-icons.tsx`). Each uses the logo's gold half-disc, and the lines draw in when the page scrolls to them. The same icons are used in the nav menu.
- **Grouping:** the practices are grouped under the three practices in the nav, each with its own anchor (`/practicas#encuestas`, `#estrategia`, `#comunicacion`). The menu jumps to them, including from the same page.
- **Featured section** (`src/components/ui/combined-featured-section.tsx`, adapted from a shadcn template):
  - the Sonora poll's findings in an animated list that can be paused;
  - Sonora careos as grouped bars in party colours;
  - two link cards.
  
  Every figure comes from the published poll.

### 5. Site-wide review and fixes
- The home page no longer ends in an empty band. The polls follow the hero, then the practices and a contact band.
- Unpublished polls are shown honestly («En preparación») instead of linking to empty pages.
- Medios has a single explanatory empty state.
- Fixes to the nav trigger contrast, the phone layout, and chart colour conventions.

### 6. Brand motion
- **Opening animation**, played once per session and skippable:
  1. the logo ring draws itself;
  2. the gold half-disc rises into it;
  3. the mark flares;
  4. the page is revealed.
- The **nav logo glows** as the pointer approaches it (`src/hooks/use-proximity-glow.ts`), and on keyboard focus or tap.

---

## Project layout

```
olivares-plata-site/
  src/
    pages/            Inicio, Encuestas, poll detail, Prácticas, Medios, Nosotros, Contacto, Admin
    components/       nav, hero, charts, explorers, stats panels, intro, practice icons
    components/ui/    shadcn-style primitives (card, navigation menu, featured section, parallax)
    content/          polls (Sonora July 2026 transcribed from La Crónica), press, parties, types
    lib/              fixed-format readers, importer, questionnaire parser, form edits, docx reader
    hooks/            use-proximity-glow
  scripts/            single-file preview build, fixture generators
  test/               importer tests with fixtures
  docs/manual.html    staff manual
```

## Tests

`npm test` runs the importer tests: both formats, the fixed column rules, the Word questionnaire, the form fields and the question edits. All pass.

## Pending from the client

- Team photos, names and roles (Nosotros)
- Final practice descriptions (the current ones restate the firm's own service lines)
- Where contact-form messages should go
- Privacy notice (aviso de privacidad)
- Ficha técnica details and PDFs for the polls; results for the announced polls
- The client's home-page templates (Inicio is provisional)

**Content rule:** no numbers are invented anywhere on the site. Missing data is labelled «Por confirmar» or «Texto pendiente del cliente».
