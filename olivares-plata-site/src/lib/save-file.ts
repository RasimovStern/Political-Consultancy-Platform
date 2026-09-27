/**
 * Offer a generated file to the person using the page.
 * Inside the claude.ai artifact preview a page may not start downloads itself, so the file goes
 * through the `downloads` capability (the viewer confirms). On the real site: a normal download.
 */
type Downloads = { save: (r: { filename: string; data: Blob | string }) => Promise<{ status: string }> }
const runtime = () => (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude

export async function saveFile(filename: string, data: Blob | string): Promise<"saved" | "declined"> {
  const rt = runtime()
  if (rt?.use) {
    const downloads = await rt.use("downloads").catch(() => null) as Downloads | null
    if (downloads) {
      try { await downloads.save({ filename, data }); return "saved" }
      catch (e) { if ((e as { code?: string }).code === "declined") return "declined" }
    }
  }
  const a = document.createElement("a")
  a.href = URL.createObjectURL(typeof data === "string" ? new Blob([data], { type: filename.endsWith(".json") ? "application/json" : "text/plain" }) : data)
  a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  return "saved"
}

/** Save a file the site ships (e.g. an Excel template) by its URL. */
export async function saveUrl(filename: string, url: string) {
  return saveFile(filename, await (await fetch(url)).blob())
}
