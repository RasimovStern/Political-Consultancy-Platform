# Website_Practice: Olivares Plata

Rebuild of the website for **Olivares Plata y Consultores**, a political consultancy in Toluca, Estado de México (*política | opinión pública | comunicación*). The site publishes their state polls, presents their practices and links the press that cites them. Staff can also turn raw Excel/CSV/Word survey files into publishable charts without a developer.

The project lives in [`olivares-plata-site/`](olivares-plata-site/). The site is in Spanish (Mexico).

- **Stack:** Vite 8, React 19, TypeScript, Tailwind CSS v4 and React Router 7, with the shadcn/ui folder structure (`src/components/ui`).
- **Libraries:** framer-motion, GSAP, recharts, dotted-map and SheetJS (`@e965/xlsx`).
- **Keys:** no AI services or API keys are needed at any point. The data interpreter and press summaries run entirely in the browser or on a small function.

---

## Quick start

```bash
cd olivares-plata-site
npm install
npm run dev            # http://localhost:5173
npm run build          # production build → dist/
npm run build:preview  # one self-contained HTML file → dist-preview/olivares-plata.html
npm test               # importer, Wikipedia and press test suites
npm run lint           # oxlint
```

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

### 2. Prácticas page
- **Custom icons:** eight practice icons drawn for the firm (`src/components/practice-icons.tsx`). Each uses the logo's gold half-disc, and the lines draw in when the page scrolls to them. The same icons are used in the nav menu.
- **Grouping:** the practices are grouped under the three practices in the nav, each with its own anchor (`/practicas#encuestas`, `#estrategia`, `#comunicacion`). The menu jumps to them, including from the same page.
- **Featured section** (`src/components/ui/combined-featured-section.tsx`, adapted from a shadcn template):
  - dotted map of Mexico with the states polled;
  - the Sonora poll's findings in an animated list that can be paused;
  - Sonora careos as grouped bars in party colours;
  - two link cards.
  
  Every figure comes from the published poll.

### 3. Site-wide review and fixes
- The home page no longer ends in an empty band. The polls follow the hero, then the practices and a contact band.
- Unpublished polls are shown honestly («En preparación») instead of linking to empty pages.
- Medios has a single explanatory empty state.
- Fixes to the nav trigger contrast, the phone layout, and chart colour conventions.

### 4. Brand motion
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
    pages/            Inicio, Encuestas, poll detail, Prácticas, Medios, Nosotros, Contacto
    components/       nav, hero, charts, explorers, stats panels, intro, practice icons
    components/ui/    shadcn-style primitives (card, navigation menu, featured section, parallax)
    content/          polls (Sonora July 2026 transcribed from La Crónica), press, parties, types
    lib/              survey interpreter, importers, questionnaire parser, statistics, docx reader
    hooks/            use-proximity-glow
  scripts/            single-file preview build, fixture generators, Mexico dot-map precompute
  test/               importer, Wikipedia and press tests with fixtures
```

## Tests

`npm test` runs the importer, Wikipedia and press suites in that order. Every check passes except one importer section. That section needs `test/fixtures/municipal_unharm.xlsx`, a large municipal-elections file (GERDA, 98,330 rows) that is not in the repository, and reports one failure until it is added. Because the suites are chained, that failure stops `npm test` before the other two. Until the file is added, run them separately with `npm run test:wiki` and `npm run test:press`.

## Pending from the client

- Team photos, names and roles (Nosotros)
- Final practice descriptions (currently provisional and labelled as such)
- Phone and email; where contact-form messages should go
- Privacy notice (aviso de privacidad)
- Ficha técnica details and PDFs for the polls; results for the announced polls
- The client's home-page templates (Inicio is provisional)

**Content rule:** no numbers are invented anywhere on the site. Missing data is labelled «Por confirmar» or «Texto pendiente del cliente».
