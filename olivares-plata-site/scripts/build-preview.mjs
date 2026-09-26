// One-file build for the claude.ai Artifact preview (replaces scripts-preview.py; no Python/PIL needed).
// Run: npm run build:preview  →  dist-preview/olivares-plata.html, then publish that file.
import fs from "node:fs"
const [src = "dist-preview/index.html", out = "dist-preview/olivares-plata.html"] = process.argv.slice(2)
let s = fs.readFileSync(src, "utf8").replaceAll("\uFFFD", "\\uFFFD")   // the publisher rejects a literal U+FFFD
// Unsplash is blocked in the Artifact sandbox: use the hero background instead (the real build keeps Unsplash).
const hero = "data:image/jpeg;base64," + fs.readFileSync("src/assets/hero-bg.jpg").toString("base64")
let n = 0; s = s.replace(/https:\/\/images\.unsplash\.com\/photo-[\w-]+\?[^'"`\s)]*/g, () => (n++, hero))
// Assemble from parts: bundled SheetJS contains literal "</head>"/"</body>" inside the inline script.
const i0 = s.indexOf('<script type="module"'), i1 = s.indexOf("</script>", i0) + 9
const script = s.slice(i0, i1), rest = s.slice(0, i0) + s.slice(i1)
const title = rest.match(/<title>[\s\S]*?<\/title>/)[0]
const links = (rest.match(/<link[^>]*>/g) ?? []).join("")
const styles = (rest.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []).join("")
fs.writeFileSync(out, '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + title + links + styles + '<div id="root"></div>' + script)
console.log("unsplash replaced", n, "bytes", fs.statSync(out).size)
