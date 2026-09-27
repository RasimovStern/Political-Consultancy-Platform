# Shape: the multi-page Olivares Plata site

Status: **in progress 2026-09-26**. Encuestas list, poll detail (Sonora), nav, layout and inner-page stubs are built. Inicio waits for the client's templates.
Source: PRODUCT.md and the client's Figma (OPYC Website_1.fig).
Type: **expansion.** It keeps the locked world (hero, logo, nav, colours) and grows the one-page prototype into the six Figma pages. AtlasIntel is a reference for structure only.

## The idea in one line

**Mexico is the index.** The firm polls state by state, so the site's signature is a dot map of Mexico, drawn in the same dots as the map in the Figma. On Encuestas it's the navigator. On every poll card it shows that card's state lit in gold. On Nosotros it shows where the firm has worked. A visitor sees what the firm covers before reading a word.

## Site map and routes

| Route | Figma frame | Mode | Job |
|---|---|---|---|
| `/` Inicio | none in Figma (see question 1) | Persuade | who they are, latest polls, press strip, contact |
| `/encuestas` | Polls | Read / Operate | find a poll by state, date or topic |
| `/encuestas/:slug` | none | Read | results, ficha técnica, PDF, how to cite |
| `/practicas` | Practices | Persuade | what they do (parallax feature rows) |
| `/medios/articulos` | Medios/Artículos | Read | press coverage, links out |
| `/medios/entrevistas` | Medios/Entrevistas | Read | TV/radio/video appearances, links out |
| `/nosotros` | Meet Us | Persuade | real people, credentials, coverage map |
| `/contacto` | Contact | Operate | send a message or find the office |
| `/admin` | Administración | Operate | staff edit content (see question 2) |
| `*` 404 | none | Operate | "Página no encontrada" in the hero style, links to Encuestas and Inicio |

Spanish slugs throughout. React Router, static hosting with SPA fallback.

## Shared frame (locked from the Figma)

- **Hero on every page.** The full-resolution data-viz background from the Figma (1280×831), parallax at about 40% of scroll speed, a navy gradient at the bottom so white text always passes 4.5:1. The page title is centred, as in the Figma. Inicio gets the full-height hero; inner pages get a **compact hero (about 44vh)**, so content starts in the first screen.
- **Logo top-left**: navy ring, gold half-disc, "OLIVARES PLATA" and the tagline. The tagline hides once the nav turns solid.
- **Nav top-right**: Contactar · Prácticas · Nosotros · Media ▾ (Artículos, Entrevistas) · Administración. It's transparent over the hero, then solid navy with blur past the hero's bottom edge. The current page gets a 2px gold underline. On phones it becomes a full-screen navy sheet with large links.
- **Footer (navy)**: logo, address, the same links, "© Olivares Plata Consultores, S.A. de C.V.", and a privacy notice link (*Aviso de privacidad*, legally expected in Mexico under the LFPDPPP once the contact form collects personal data).

## Visual world below the hero

**Colour** (locked brand plus working neutrals)

| Token | Hex | Use |
|---|---|---|
| `--night` | `#060A26` | hero ground, nav solid, footer, dark sections |
| `--navy` | `#2E3A9C` | logo, primary buttons, links, non-leading result bars |
| `--gold` | `#F2CF3A` | the one highlight: the leading result, the lit state, the active nav underline, focus rings |
| `--signal` | `#EE9336` | rare data accent from the image (change arrows, "nuevo" tag) |
| `--sky` | `#8EC5EA` | eyebrows and labels on dark |
| `--ground` | `#F3F4F8` | page body (cool paper, a slight navy tint) |
| `--ink` / `--ink-soft` | `#0E1433` / `#545C7A` | text |
| `--line` | ink at 12% | hairlines |

Gold on the light ground fails as text, so it's only ever a fill, bar or underline, and text on gold is always `--night`.

**Colour rule for results (updated 2026-09-26, after the DW reference):** questions about **parties or candidates** use each party's conventional colour (PAN `#1D4E9E`, PRI `#D9272E`, PVEM `#3FA535`, PT `#E9B600`, MC `#E8620E`, Morena `#7A1E2E`), applied the same way to every party, as DW and the Mexican press do. No sabe, Ninguno and Otro are greys. **Every other question** (approval, agenda, yes/no) stays neutral: navy and gold, grey for No sabe. Party colours fail colour-blind separation (PRI/PVEM), so every mark is also labelled in text, bars have 2px gaps, and every chart has a table view.

**Type** (confirmed 2026-09-26)
- **Schibsted Grotesk** for headings and UI. It was drawn for a news publisher, so it reads "cited in the press" and suits the media audience. It has a full Spanish character set.
- **IBM Plex Mono** only for data: n, margin of error, dates in the ficha técnica, tabular figures.
- It replaces Inter from the prototype, which PRODUCT.md's "modern consultancy" deserves better than.

**Surfaces.** Flat, with hairline borders and a 12px radius on cards. No shadows except the solid nav. Grids of cards stay 2 columns at desktop, as the Figma lays out, because 2 columns give each card room for its map.

## Page by page

### Encuestas (the core)
Layout follows the Figma: **filter column on the left, 2-column card grid on the right.**

- **Filter column (sticky)**
  - The **dot map of Mexico**, about 260px wide. States that have polls sit in navy and the rest in a pale tint. Hover shows the state name and how many polls it has. Click filters by that state (the dot map is the filter, not decoration). A text list of the same states sits under it for keyboard and screen-reader users.
  - **Tema**: Electoral · Aprobación · Agenda pública (chips).
  - **Fecha**: year select, newest first.
  - Search box ("Buscar por estado o tema").
  - "Limpiar filtros" appears only when a filter is active.
- **Poll card** (the Figma card, made informative)
  - The top half shows the mini dot map with **this poll's state lit in gold**. It replaces the Figma's identical grey map on every card, so no two cards look alike.
  - Then the title "Encuesta Sinaloa | Mayo 2026", a one-line headline finding ("Morena encabeza con 12 puntos de ventaja" style, written by the client), the top 3 results as bars, and a meta row: `n = 1,200 · ±2.8% · Vivienda cara a cara`.
  - The whole card links to the detail page, and it has a separate PDF icon button.
- **On phones** the filter column becomes a "Filtrar" button that opens a bottom sheet. The map sits at the top of that sheet.
- **Empty filter result**: "No hay encuestas para Durango en 2025", with buttons to clear each filter.

### Encuesta detail (new, not in the Figma)
What a journalist needs, in order:
1. Title, state and date, then the **headline finding** in large type.
2. **Resultados**: full bars for each question. Each question has its own block and its own "Pregunta:" wording in italics, because in Mexican poll reporting the exact question wording is part of the result.
3. **Ficha técnica** as a definition list in mono: fecha de levantamiento, población objetivo, tamaño de muestra, margen de error, nivel de confianza, método (vivienda, telefónica, en línea), patrocinador. Plus an optional line: "Estudio entregado a la autoridad electoral (INE / IEEM)". Mexican electoral law expects published polls to be filed with the electoral authority, and showing it builds trust.
4. **Descargar informe (PDF)**, as the primary button.
5. **Cómo citar**: a ready sentence ("Olivares Plata Consultores, Encuesta Sinaloa, mayo de 2026, n = 1,200, ±2.8%") with a copy button, for journalists.
6. "Más encuestas de Sinaloa" (up to 3 cards).

### Prácticas
Keeps the parallax feature component, now integrated: three rows (Encuestas y estudios de opinión · Estrategia política · Comunicación), each with a real photo or illustration, a short paragraph and a list of deliverables. It ends with a navy band: "¿Tiene un proyecto? Contactar".

### Medios: Artículos and Entrevistas
- Tabs for Artículos and Entrevistas under the compact hero (two routes, one layout), plus a **filter column** as in the Figma: Medio (outlet) and Año.
- **Article card**: outlet logo on white (La Crónica, El Financiero…), date, headline, a one-line summary, and an external-link icon. It opens the original in a new tab.
- **Interview card**: 16:9 still with a play badge, outlet and programme ("El Financiero Bloomberg, *Sin Línea*"), date, topic.
- A **press strip** of the same outlet logos, in greyscale, on Inicio and Nosotros ("Nos han citado"). Only outlets that actually cited them.

### Nosotros
- A short statement of who they are and since when.
- **Coverage map**: the big dot map with every state they've polled in lit, and an honest count underneath ("Estudios en 14 estados"). The numbers come from the poll data file, so they never drift.
- **Team grid**: photo, name, role, one line of background, LinkedIn. **Only the firm's real people.** The AtlasIntel staff screenshots in the Figma are removed.

### Contacto
Follows the Figma: firm details on the left, form on the right.
- **Left**: "OLIVARES PLATA Y CONSULTORES", the address (San Juan 201, Plazas de San Buenaventura, 50110 Toluca de Lerdo, Méx.), phone and email as selectable text with copy buttons, and "Ver en Google Maps" as a link out (no embedded map iframe, so it loads fast and needs no cookie notice).
- **Form** (the Figma's 3 inputs + textarea + buttons): Nombre, Correo, Organización (optional), Mensaje. Validation and errors in Spanish ("Escriba un correo válido"), a privacy-notice checkbox, and a success state saying where the reply comes from.
- Submission goes through a form service (Formspree or Netlify Forms) to their email. No backend to maintain.

### Administración (depends on question 2)
Recommendation: **Decap CMS** at `/admin`. It's free and stores polls, articles and interviews as files in the site's own repository. Staff log in, fill in a form (state, date, n, margin of error, results, PDF upload) and publish, and the site rebuilds itself. There's no database or server to pay for. The nav item links there.

### Inicio (depends on question 1)
Full hero ("Datos claros para decisiones políticas" + Contactar / Ver encuestas), then:
- the **3 latest polls** as cards
- the Prácticas teaser (3 short blocks linking to /practicas)
- the press strip
- a contact band

## Motion (one orchestrated moment, the rest quiet)
- **The moment**: on Encuestas, the big map's dots fade in state by state (about 600ms total). Hovering a card lights its state on the big map, and hovering a state brings its cards forward. Map and grid feel like one instrument.
- The hero parallax on every page, and the Prácticas row reveals from the component.
- Everything else only transitions colour and opacity. All motion is gated by `prefers-reduced-motion`.

## Theme
Light body with navy hero, nav and footer, committed as a single look. Every colour is set explicitly, so the site looks the same whatever the visitor's system theme is. The prototype's dark-mode tokens get dropped, because a firm's brand site gains nothing from flipping.

## States and edge cases
- Long state names (Coahuila de Zaragoza, Michoacán de Ocampo) wrap on cards and never truncate.
- A poll with no PDF yet shows "Informe disponible pronto", with the button disabled.
- A poll whose results don't add up to 100 (No sabe / No contestó) shows those rows too, greyed. They never get dropped silently.
- A missing image falls back to the outlet name set in type.
- Numbers use Mexican formatting: `1,200` and `2.8%`, not the Spanish-from-Spain `1.200` / `2,8`. That fixes a bug in the prototype, which used `es-ES`; it should be `es-MX`.
- Pages get Spanish titles and descriptions for search and link previews. Every poll page gets its own preview text.

## Build notes
- **Map data**: public-domain boundaries of Mexico's 32 states (INEGI or Natural Earth). A small build script turns them into about 1,500 dots, each tagged with its state code, as one small JSON file. No map library at runtime.
- Content lives in `src/content/` as one file per poll, article and interview (JSON or Markdown), so it's Decap-ready from day one.
- The map pushes Encuestas toward the top of its estimate (10h rather than 6h). The overall estimate stays within 30–50h (40–65h with the CMS).

## Files touched
| File | Change |
|---|---|
| `src/index.css` | tokens above, Schibsted Grotesk, dark-mode tokens removed |
| `src/App.tsx` | router + shared layout |
| `src/components/site-nav.tsx` | Media dropdown, active underline, phone sheet |
| `src/components/hero.tsx` | `size="full" \| "compact"`, page title prop |
| `src/components/mexico-dot-map.tsx` | new: big and mini variants, highlight + click |
| `src/components/poll-card.tsx`, `poll-filters.tsx` | new, split from polls-section |
| `src/pages/*` | one file per route |
| `src/content/*`, `scripts/build-map.ts` | content files, map generator |
| `public/admin/*` | Decap CMS config (if question 2 = yes) |

## Checks when it ships
One round of desktop (1280) and phone (390) screenshots: Inicio hero, Encuestas with a state selected, a poll detail page, Medios, Contacto with a form error, and the phone filter sheet. Then one batch of fixes.

## Open questions for Riven
1. ~~Is there a home page?~~ **Answered:** the client will send templates for Inicio. Until then `/` opens Encuestas.
   Original question: **Is there a home page?** The Figma has none. My recommendation is a light Inicio as above. The alternative is making Encuestas the landing page, as AtlasIntel does.
2. ~~What is Administración?~~ **Answered:** not needed for now. The nav item is hidden and Encuestas takes its slot.
   Original question: **What is Administración?** My recommendation is Decap CMS so staff publish polls themselves (+8–16h). Otherwise it's just a link to something they already use.
3. ~~Type~~ **Answered:** Schibsted Grotesk.
4. ~~Poll topics~~ **Answered:** Electoral / Aprobación / Agenda pública confirmed.
5. **Answered: coming.** Real content: team, practice texts, polls with PDFs and exact question wording, media links, the form's destination email, and the privacy notice text.

## Chart grammar (added 2026-09-26)
Reference: DW election graphics (vote share in party colours, value on top in ink, names under the baseline, source line). The DW page itself couldn't be opened from the build environment, so this follows DW's usual format.
| Question type | Chart |
|---|---|
| Vote by party | vertical bars, party colours, value on top |
| Careos (head-to-heads) | small multiples on one shared scale, label above each bar, party tag |
| "Nunca votaría" | horizontal bars, party colours |
| Candidate preference | horizontal bars, leader gold, rest navy, Ninguno/No sabe grey; subgroup panel shows its base ("26% de la muestra") |
| Opinion of people | diverging bars (negativa orange left, positiva navy right), Ns/Nc and balance columns, sorted by balance |
| Approval, yes/no, two options | one 100% bar, navy / gold / grey |
Every chart: question as title, "en %", hover and focus tooltip, "Ver tabla" toggle, "Fuente: …" line.
Data that doesn't add up is never drawn: it shows a "Cifra por confirmar" notice with the printed values (first case: Durazo approval in the Sonora poll, printed as 50 / 50 / 19).

## Sharp system and navigation (added 2026-09-26)
- **Critique before the change:** 6.5/10 overall. The visual identity scored 4 because of the template look: 16px corners on every card, pill buttons and chips, cards that lift on hover.
- **Corners:** 2px on everything (cards, buttons, chips, inputs, popups, focus rings). Chart bar ends 2px. There are no pills and no rounded dots; legend keys are small squares.
- **Hover:** cards change border colour to ink instead of lifting.
- **Nav:** it turns solid at a fixed **80px** of scroll, with a 150ms transition (it used to switch at the bottom of the hero, over 300ms). Desktop uses `navigation-menu-1` (Base UI):
  - **Encuestas** panel: an "archivo" block, the 4 most recent polls, and links by topic (`/encuestas?tema=…`)
  - **Prácticas** and **Media** panels with icons and one-line descriptions
  - **Nosotros** as a plain link, and **Contactar** as a gold button
- **Phones and tablets:** a full-screen grouped sheet (Encuestas · Prácticas · Media · Firma).

## Motion and scroll fixes (added 2026-09-26)
- **Parallax:** native scrolling by default. Lenis smooth scroll stacked a second easing on top of trackpad momentum and felt laggy. `smoothScroll` is still available as a prop (the Osmo demo keeps it on). Home layer travel is gentler: `[55, 42, 30, 8]` instead of Osmo's `[70, 55, 40, 10]`.
- **Nav breakpoint:** the desktop menu shows from 768px (it was 1024px). The tagline shows from 1024px.
- **Nav motion:**
  - on first load the bar slides down and the items stagger in (45ms apart)
  - the hover underline grows from the left, and the current section keeps a gold bar
  - panel contents rise in one by one when a menu opens
  - on scroll the logo scales down and the tagline folds away
  - the Contactar arrow nudges right on hover
  - the phone sheet unrolls, with its groups staggered
  - all of it is off under reduced motion
- **Compared with atlasintel.org** (menu: Practices · Tools · Our Team · Media · Contact · Login): same order logic and same Media grouping. OP adds Encuestas as the first item, because public polls are its main product. Login is not needed now that Administración is dropped.
