/**
 * Reads .xlsx, .xls (Excel 97–2003) and .csv into plain row arrays, the same shape the
 * importers expect. Uses SheetJS CE 0.20.x (npm mirror @e965/xlsx; the old `xlsx@0.18.5`
 * on npm has known vulnerabilities).
 */
import * as XLSX from "@e965/xlsx"
import type { Cell, SheetIn } from "@/lib/survey-import"

export const ACCEPTED = [".xlsx", ".xls", ".csv"] as const
export const ACCEPT_ATTR = ".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"

export const extOf = (name: string) => (name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "")

/** CSV from Excel in Spanish locales is often Windows-1252 and separated by ";". */
function decodeCsv(buf: ArrayBuffer): string {
  const utf8 = new TextDecoder("utf-8").decode(buf)
  const text = utf8.includes(String.fromCharCode(0xfffd))  /* U+FFFD = undecodable byte; written this way so minifiers keep it escaped */ ? new TextDecoder("windows-1252").decode(buf) : utf8
  return text.replace(/^﻿/, "")
}
const decodeCsvHead = (buf: ArrayBuffer) => decodeCsv(buf.slice(0, 64 * 1024))

/**
 * Small RFC 4180 CSV parser (quotes, doubled quotes, CR/LF, embedded newlines).
 * Much lighter than SheetJS for big files: a 66 MB / 485k-row CSV parses in a couple of seconds.
 * Cells stay strings (empty → null); the importers convert numbers and dates themselves.
 */
export function parseCsv(text: string, sep: string): Cell[][] {
  const rows: Cell[][] = []; let row: Cell[] = []; let i = 0; const n = text.length
  const S = sep.charCodeAt(0), Q = 34, CR = 13, LF = 10
  while (i < n) {
    let cell: string
    if (text.charCodeAt(i) === Q) {                      // quoted cell
      let j = i + 1, out = ""
      for (;;) {
        const k = text.indexOf('"', j)
        if (k < 0) { out += text.slice(j); i = n; break }
        out += text.slice(j, k)
        if (text.charCodeAt(k + 1) === Q) { out += '"'; j = k + 2; continue }
        i = k + 1; break
      }
      cell = out
    } else {                                             // plain cell: scan to separator or line end
      let j = i
      while (j < n) { const c = text.charCodeAt(j); if (c === S || c === LF || c === CR) break; j++ }
      cell = text.slice(i, j); i = j
    }
    const t = cell.trim(); row.push(t === "" ? null : t)
    const c = text.charCodeAt(i)
    if (c === S) { i++; if (i === n) row.push(null); continue }
    if (c === CR) i++
    if (text.charCodeAt(i) === LF) i++
    rows.push(row); row = []
  }
  if (row.length) rows.push(row)
  return rows
}

function guessSeparator(text: string): string {
  const first = text.split(/\r?\n/).find(l => l.trim()) ?? ""
  if (/^sep=(.)/i.test(first)) return first.slice(4, 5)
  const count = (c: string) => first.split(c).length - 1
  return [";", "\t", ","].sort((a, b) => count(b) - count(a))[0]
}

function toSheets(wb: XLSX.WorkBook): SheetIn[] {
  return wb.SheetNames.map(name => ({
    sheet: name,
    data: (XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null, blankrows: true }) as Cell[][])
      .map(r => r.map(c => (typeof c === "string" ? c.trim() : c))),
  }))
}

export function readWorkbook(buf: ArrayBuffer, fileName: string): SheetIn[] {
  const ext = extOf(fileName)
  if (ext === ".csv") {
    const text = decodeCsv(buf).replace(/^sep=.\r?\n/i, "")
    const data = parseCsv(text, guessSeparator(decodeCsvHead(buf)))
    // A CSV has one sheet. Name it so the importers can find it.
    const head = (data.find(r => r.some(c => c != null && String(c).trim() !== "")) ?? []).map(c => String(c ?? "").trim().toLowerCase())
    const isMicro = head.some(h => ["ponderador", "peso", "factor"].includes(h)) && head.some(h => ["folio", "id"].includes(h))
    return [{ sheet: head.includes("pregunta") ? "Resultados" : isMicro ? "Datos" : fileName.replace(/\.[^.]+$/, ""), data }]
  }
  return toSheets(XLSX.read(buf, { type: "array", cellDates: true, dense: true }))
}

/** Reads in a Web Worker when available (keeps the page responsive on big files), else inline. */
export async function readSpreadsheet(file: File): Promise<SheetIn[]> {
  const buf = await file.arrayBuffer()
  if (typeof Worker === "undefined") return readWorkbook(buf, file.name)
  const { default: SheetWorker } = await import("@/lib/spreadsheet.worker?worker&inline")
  return new Promise((resolve, reject) => {
    const w: Worker = new SheetWorker()
    w.onmessage = (e: MessageEvent<{ ok: boolean; sheets?: SheetIn[]; error?: string }>) => {
      w.terminate(); e.data.ok ? resolve(e.data.sheets!) : reject(new Error(e.data.error))
    }
    w.onerror = e => { w.terminate(); reject(new Error(e.message || "Error al leer el archivo")) }
    w.postMessage({ buf, name: file.name }, [buf])   // transfer, don't copy, the bytes
  })
}
