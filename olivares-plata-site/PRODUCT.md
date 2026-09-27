# PRODUCT.md: Olivares Plata

## What it is
Website for **Olivares Plata y Consultores, S.A. de C.V.**, a political consultancy in Mexico. Tagline: *política | opinión pública | comunicación*. They run public-opinion polls (state-level: Sinaloa, Michoacán, Durango, Edomex…), advise on political strategy and communication, and appear in national media (El Financiero/Bloomberg, La Crónica).

This is a **rebuild of their existing site** (olivaresplata.com.mx). AtlasIntel (atlasintel.org) is a **reference for structure and behaviour only**: a poll archive that reads like a data product, a nav that changes state on scroll. Nothing of AtlasIntel's branding, copy, people or data is used.

## Audiences (all four matter)
1. **Journalists and media**: need to find a poll fast, cite it correctly (date, sample, margin of error, method) and download the PDF.
2. **General public**: read results without statistical training.
3. **Political clients** (candidates, parties, campaign teams): judge whether this firm is credible enough to hire.
4. **Government and institutions**: same credibility judgement, plus a way to reach the firm.

The shared need is **trust**. Every design choice should make the firm look rigorous, current and reachable.

## Personality
**Modern consultancy.** Confident, polished and strategy-led, with purposeful motion and imagery. Data is the proof, not the whole personality. Serious, never flashy. Never partisan in tone.

## Surfaces and modes
| Surface | Mode | Visitor succeeds when… |
|---|---|---|
| Inicio / hero, Prácticas | Persuade | they understand what the firm does and want to talk to it |
| Encuestas (list + detail) | Read / Operate | they find a poll by state or date and get the numbers and the PDF |
| Medios: Artículos, Entrevistas | Read | they see the firm is cited by serious outlets |
| Nosotros | Persuade | they see real people with real credentials |
| Contacto | Operate | they send a message or find the office in under a minute |
| Administración | Operate | staff add a poll or article without a developer (scope TBD) |

## Locked (from the client's Figma)
- **Hero on every page**: full-bleed blurred data-viz background (navy, light blue, orange bars), page title centred.
- **Logo**: navy open ring + gold half-disc, with "OLIVARES PLATA" and the tagline beneath. Top-left.
- **Nav**: top-right. Contactar · Prácticas · Nosotros · Media (Artículos, Entrevistas) · Administración.
- **Colours**: night navy `#060A26`, logo navy `#2E3A9C`, gold `#F2CF3A`, with the image's orange `#EE9336` and light blue `#8EC5EA` as data accents.
- Everything **below the hero** is open to improvement.

## Content truths
- Language: **Spanish (Mexico)**. Use accents properly (Prácticas, Administración, Michoacán) even where the Figma omits them.
- Every poll shows: state/region, fieldwork date, sample size (n), margin of error, method, and a PDF.
- No office address, phone or email on the site (client decision, 2026-09). Contact is the form only.
- No outside services: no API calls, maps, Wikipedia or link lookups; fonts are bundled.
- Media items link out to the original article or video.

## Anti-references
- **AtlasIntel's identity**: its logo, palette, copy, and above all its team photos (the Figma's "Meet Us" placeholders are AtlasIntel staff and must be replaced).
- Generic SaaS landing pages: gradient blobs, stock "diverse team at laptop" photos, emoji icons.
- Partisan colour coding (red vs blue) or anything that reads as campaign material for one side.
- Clickbait poll framing.

## Constraints
- Must work well on phones: journalists and the public often arrive from social links.
- Accessible contrast on the dark hero; respect reduced motion.
- Low traffic, so hosting can be static and cheap. Poll and media data should live in a simple data file or a lightweight CMS.
- Stack: Vite + React + TypeScript + Tailwind v4, shadcn structure.

## Open questions (for Riven)
- What exactly is "Administración": a staff login, or a link to an existing panel?
- Where do contact-form messages go?
- Real team, practice texts, poll list and PDFs, media links.
- Which of the media items are Olivares Plata's own appearances?
