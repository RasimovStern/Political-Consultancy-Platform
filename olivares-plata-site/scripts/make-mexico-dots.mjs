// Precomputes the dotted Mexico grid used by the Prácticas map (src/components/ui/combined-featured-section.tsx).
// Run once after changing the grid options: node scripts/make-mexico-dots.mjs
import fs from "node:fs"
import { getMapJSON } from "dotted-map"
fs.mkdirSync("src/content/generated", { recursive: true })
fs.writeFileSync("src/content/generated/mexico-dots.json", getMapJSON({ height: 60, grid: "diagonal", countries: ["MEX"] }))
