/// <reference lib="webworker" />
// Parses spreadsheets off the main thread so large files (up to 70 MB) don't freeze the page.
import { readWorkbook } from "@/lib/read-spreadsheet"

self.onmessage = (e: MessageEvent<{ buf: ArrayBuffer; name: string }>) => {
  try {
    const sheets = readWorkbook(e.data.buf, e.data.name)
    ;(self as unknown as Worker).postMessage({ ok: true, sheets })
  } catch (err) {
    ;(self as unknown as Worker).postMessage({ ok: false, error: (err as Error).message })
  }
}
