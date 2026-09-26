/**
 * Minimal .docx reader: paragraphs with their text and Word list numbering.
 * A .docx is a zip; this reads word/document.xml with the platform's own inflater
 * (DecompressionStream, in every current browser and in Node 18+), so no library is needed.
 */

export type DocxParagraph = {
  text: string                              // tabs kept as \t, line breaks as \n
  list?: { id: string; level: number; n: number }   // Word auto-numbering; n = the number Word shows
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Read one file out of a zip archive (stored or deflated entries). */
export async function unzipEntry(buf: ArrayBuffer, name: string): Promise<Uint8Array | null> {
  const b = new Uint8Array(buf), v = new DataView(buf)
  let eocd = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) return null
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  for (let k = 0; k < count; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) return null
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true)
    const nLen = v.getUint16(p + 28, true), xLen = v.getUint16(p + 30, true), cLen = v.getUint16(p + 32, true)
    const local = v.getUint32(p + 42, true)
    const entry = dec.decode(b.subarray(p + 46, p + 46 + nLen))
    if (entry === name) {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
      const raw = b.subarray(start, start + size)
      return method === 0 ? raw : method === 8 ? inflateRaw(raw) : null
    }
    p += 46 + nLen + xLen + cLen
  }
  return null
}

const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&")

/** Paragraphs of a .docx body, in order (tables flattened row by row, cells separated by tabs). */
export async function readDocx(buf: ArrayBuffer): Promise<DocxParagraph[]> {
  const xml = await unzipEntry(buf, "word/document.xml")
  if (!xml) throw new Error("No es un documento de Word válido (.docx).")
  const doc = new TextDecoder().decode(xml)
  const counters = new Map<string, number[]>()
  const out: DocxParagraph[] = []
  for (const m of doc.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)) {
    const p = m[0]
    let text = ""
    for (const t of p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>|<w:cr\/>/g))
      text += t[1] !== undefined ? unescapeXml(t[1]) : t[0].startsWith("<w:tab") ? "\t" : "\n"
    const num = p.match(/<w:numPr>[\s\S]*?<\/w:numPr>/)?.[0]
    let list: DocxParagraph["list"]
    if (num) {
      const id = num.match(/<w:numId w:val="(\d+)"/)?.[1], level = +(num.match(/<w:ilvl w:val="(\d+)"/)?.[1] ?? 0)
      if (id && id !== "0") {
        const c = counters.get(id) ?? []; c[level] = (c[level] ?? 0) + 1; c.length = level + 1; counters.set(id, c)
        list = { id, level, n: c[level] }
      }
    }
    if (text.trim() || list) out.push({ text, list })
  }
  return out
}
