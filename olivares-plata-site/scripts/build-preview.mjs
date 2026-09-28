// One-file build for the claude.ai Artifact preview (replaces scripts-preview.py; no Python/PIL needed).
// Run: npm run build:preview  →  dist-preview/olivares-plata.html, then publish that file.
import fs from "node:fs"
const [src = "dist-preview/index.html", out = "dist-preview/olivares-plata.html"] = process.argv.slice(2)
let s = fs.readFileSync(src, "utf8").replaceAll("\uFFFD", "\\uFFFD")   // the publisher rejects a literal U+FFFD
// Assemble from parts: bundled SheetJS contains literal "</head>"/"</body>" inside the inline script.
const i0 = s.indexOf('<script type="module"'), i1 = s.indexOf("</script>", i0) + 9
const script = s.slice(i0, i1), rest = s.slice(0, i0) + s.slice(i1)
const title = rest.match(/<title>[\s\S]*?<\/title>/)[0]
const links = (rest.match(/<link[^>]*>/g) ?? []).join("")
const styles = (rest.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []).join("")
fs.writeFileSync(out, '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + title + links + styles + '<div id="root"></div>' + script)
console.log("bytes", fs.statSync(out).size)
