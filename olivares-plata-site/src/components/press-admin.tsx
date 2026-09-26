import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react"
import { saveFile } from "@/lib/save-file"
import { Link } from "react-router-dom"
import { Check, ClipboardPaste, Download, ExternalLink, ImageUp, Info, Link2, Loader2, Pencil, RefreshCw, RotateCcw, Save, Sparkles, Trash2, TriangleAlert } from "lucide-react"
import { PressCard } from "@/components/press-card"
import { COUNTRY_NAME, getPressDrafts, pressId, removePressDraft, savePressDraft, type PressItem } from "@/content/press"
import { normaliseUrl, previewLink, type PreviewVia } from "@/lib/link-preview"
import { summarize } from "@/lib/article-text"
import { aiSummarize } from "@/lib/ai-summary"
import { fixTitle } from "@/lib/title-case"
import { cn } from "@/lib/utils"

const VIA: Record<PreviewVia, string> = {
  sitio: "Titular, imagen y resumen tomados de la nota",
  microlink: "Titular, imagen y descripción obtenidos con Microlink (servicio de respaldo)",
  youtube: "Video de YouTube: miniatura y título automáticos",
  dominio: "Solo se reconoció el medio",
}
const field = "rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-[15px] font-normal text-ink outline-none focus:border-navy"
const EMPTY: PressItem = { id: "", url: "", title: "", kind: "articulo" }
const FORM_KEY = "op:medios:formulario:v1"

type Field = "title" | "description" | "image" | "outlet" | "country" | "published" | "author" | "kind"
type SummarySource = "ia" | "ia-texto" | "automatico" | "texto"
type Options = { summary?: string; summaryVia?: SummarySource; teaser?: string; words?: number; aiConfigured?: boolean; aiTitle?: string; originalTitle?: string }
type FormState = { url: string; item: PressItem | null; auto: Partial<PressItem>; edited: Field[]; options: Options; via: PreviewVia | null; warn: string }
const BLANK: FormState = { url: "", item: null, auto: {}, edited: [], options: {}, via: null, warn: "" }
const FIELDS: Field[] = ["title", "description", "image", "outlet", "country", "published", "author", "kind"]

const loadForm = (): FormState => { try { return { ...BLANK, ...JSON.parse(localStorage.getItem(FORM_KEY) ?? "null") } } catch { return BLANK } }

/** Shrinks an uploaded or pasted image to ≤1200 px JPEG so it fits in the browser's storage. */
async function fileToDataUrl(f: Blob): Promise<string> {
  const img = new Image(); img.src = URL.createObjectURL(f); await img.decode()
  const k = Math.min(1, 1200 / img.naturalWidth); const c = document.createElement("canvas")
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src)
  return c.toDataURL("image/jpeg", 0.82)
}

/** Text copied from a news page (Ctrl+A, Ctrl+C) → headline guess + extractive summary. */
function fromPastedText(text: string, avoid: string[]) {
  const lines = text.split(/\r?\n/).map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean)
  const firstLong = lines.findIndex(l => l.length > 140)
  const headline = lines.slice(0, firstLong < 0 ? 12 : firstLong).find(l => { const w = l.split(" ").length; return w >= 5 && w <= 30 && !/[.:]$/.test(l) && !/[|•»]/.test(l) })
  // Only paragraph-like lines (long, ending like a sentence) feed the summary: menus, bylines, the headline and captions don't.
  const body = lines.filter(l => l.length > 60 && /[.!?…"»”)]$/.test(l) && l !== headline)
  const words = body.join(" ").split(/\s+/).length
  return { headline, summary: summarize(body, { avoid: [...avoid, headline ?? ""] }), words }
}

/**
 * /admin «Medios»: paste (or type) the link of a news article or interview. The site fills in
 * the headline, the image and a summary on its own; every field stays editable, and a field the
 * admin has edited is never overwritten by a later lookup. The unfinished form survives a reload.
 */
export function PressAdmin() {
  const [init] = useState(loadForm)
  const [url, setUrl] = useState(init.url)
  const [item, setItem] = useState<PressItem | null>(init.item)
  const [auto, setAuto] = useState<Partial<PressItem>>(init.auto)            // last automatic value of each field
  const [edited, setEdited] = useState<Set<Field>>(new Set(init.edited))      // fields the admin changed by hand
  const [options, setOptions] = useState<Options>(init.options)
  const [via, setVia] = useState<PreviewVia | null>(init.via)
  const [warn, setWarn] = useState(init.warn)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(init.item ? "Se recuperó la nota que estaba editando." : "")
  const [pasted, setPasted] = useState("")
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState("")
  const aiSeq = useRef(0)
  const [saved, setSaved] = useState(getPressDrafts)
  const fileInput = useRef<HTMLInputElement>(null)
  const lastRun = useRef(init.item?.url ?? "")
  const seq = useRef(0)
  const source = useRef(init.item ? (normaliseUrl(init.url) ?? "") : "")     // link the current form was filled from
  // Latest form values for async lookups (a lookup that finishes later must not use stale state).
  const live = useRef({ item, edited, options, saved })
  useEffect(() => { live.current = { item, edited, options, saved } }, [item, edited, options, saved])

  // Keep the unfinished form in this browser so a reload or a closed tab doesn't lose edits.
  useEffect(() => {
    try {
      if (!item && !url) localStorage.removeItem(FORM_KEY)
      else localStorage.setItem(FORM_KEY, JSON.stringify({ url, item, auto, edited: [...edited], options, via, warn } satisfies FormState))
    } catch { /* storage full or blocked */ }
  }, [url, item, auto, edited, options, via, warn])

  /** Fills every field the admin hasn't edited; edited fields keep the admin's text. */
  const fill = (next: Partial<PressItem>, base: PressItem | null, keep: Set<Field>) => {
    const out: PressItem = { ...EMPTY, ...(base ?? {}) }
    for (const k of FIELDS) if (!keep.has(k) && next[k] !== undefined) (out as Record<string, unknown>)[k] = next[k]
    out.url = next.url ?? out.url
    return out
  }

  const run = async (raw: string, fresh = false) => {
    const clean = normaliseUrl(raw)
    if (!clean) { setWarn("Eso no parece un enlace. Pegue la dirección completa de la nota (https://…)."); return }
    const my = ++seq.current
    lastRun.current = clean                                                   // the typing timer won't look it up again
    setNotice(""); setWarn(""); setBusy(true)
    const r = await previewLink(clean, { fresh })
    if (my !== seq.current) return                                          // a newer link was pasted meanwhile
    setBusy(false); setVia(r.via); setWarn(r.error ?? "")
    const { summary, summaryVia, words, description: teaser, guessed: _g, aiConfigured, aiTitle, ...meta } = r.meta // eslint-disable-line @typescript-eslint/no-unused-vars
    const { item, edited, options, saved } = live.current
    const sameArticle = !!item && (source.current === clean || item.url === clean)   // judged by the link the admin gave
    source.current = clean
    const keep = sameArticle ? new Set(edited) : new Set<Field>()            // a different article starts clean
    if (sameArticle && r.meta.guessed) keep.add("title")                    // a guess from the link never replaces a real headline
    if (!sameArticle) { setEdited(keep); setPasted("") }
    // Claude's Spanish headline goes on the card; the outlet's own headline stays one click away.
    const next: Partial<PressItem> = { ...meta, title: aiTitle ?? meta.title ?? "", description: summary ?? teaser, kind: meta.kind ?? "articulo", country: meta.country ?? "MX" }
    const titles = aiTitle ? { aiTitle, originalTitle: meta.title } : {}
    setOptions(sameArticle && /texto/.test(options.summaryVia ?? "") && summaryVia !== "ia" ? { ...options, teaser, aiConfigured } : { summary, summaryVia, teaser, words, aiConfigured, ...titles })
    if (!sameArticle) setAiNote("")
    setAuto(next)
    const existing = saved.find(s => s.url === r.meta.url)
    setItem(prev => ({ ...fill(next, sameArticle ? prev : null, keep), id: (sameArticle && prev?.id) || existing?.id || pressId(r.meta) }))
  }

  // Typing a link (not only pasting) also triggers the lookup, after a short pause.
  useEffect(() => {
    const clean = normaliseUrl(url)
    if (!clean || clean === lastRun.current || !/^https?:\/\/[^/]+\.[a-z]{2,}\/.+/i.test(clean)) return
    const t = setTimeout(() => { if (normaliseUrl(url) !== lastRun.current) run(url) }, 700)
    return () => clearTimeout(t)
  }, [url]) // eslint-disable-line react-hooks/exhaustive-deps

  const onPasteUrl = (e: ClipboardEvent<HTMLInputElement>) => {
    const t = e.clipboardData.getData("text"); if (normaliseUrl(t)) { e.preventDefault(); setUrl(t.trim()); run(t) }
  }
  const set = <K extends Field>(k: K, v: PressItem[K]) => { setItem(i => i && { ...i, [k]: v }); setEdited(s => new Set(s).add(k)) }
  const restore = (k: Field) => { setItem(i => i && { ...i, [k]: auto[k] }); setEdited(s => { const n = new Set(s); n.delete(k); return n }) }
  const restoreBtn = (k: Field) => edited.has(k) && auto[k] !== undefined && auto[k] !== item?.[k] ? (
    <button type="button" onClick={() => restore(k)} className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs font-normal text-navy">
      <RotateCcw size={12} />Editado · usar el automático</button>) : null

  // Article text pasted by the admin (for pages the site can't open). A key-sentence summary appears
  // at once; Claude's Spanish summary replaces it a moment later (unless the admin already edited it).
  const applyPastedText = (text: string) => {
    setPasted(text); setAiNote("")
    const my = ++aiSeq.current
    if (!item || text.trim().length < 200) { setAiBusy(false); return }
    const r = fromPastedText(text, [item.title, options.teaser ?? ""])
    const headline = via === "dominio" && r.headline ? fixTitle(r.headline, { lang: item.lang, context: [text] }) : undefined
    const put = (summary: string, summaryVia: SummarySource, aiTitle?: string | null) => {
      const title = aiTitle ?? headline
      setOptions(o => ({ ...o, summary, summaryVia, words: r.words, ...(aiTitle ? { aiTitle, originalTitle: o.originalTitle ?? headline ?? item.title } : {}) }))
      setAuto(a => ({ ...a, description: summary, ...(title ? { title } : {}) }))
      setItem(i => i && {
        ...i,
        ...(!live.current.edited.has("description") ? { description: summary } : {}),
        ...(title && !live.current.edited.has("title") ? { title } : {}),
      })
    }
    if (r.summary) put(r.summary, "texto")
    setAiBusy(true)
    setTimeout(async () => {
      if (my !== aiSeq.current) return                                        // still typing / pasted again
      const body = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 60).join("\n\n") || text
      const ai = await aiSummarize({ text: body, title: headline ?? item.title, outlet: item.outlet, lang: item.lang })
      if (my !== aiSeq.current) return
      setAiBusy(false)
      if ("reason" in ai) setAiNote(`${ai.reason} Se usa el resumen automático.`)
      else put(ai.summary, "ia-texto", ai.title)
    }, 900)
  }
  // An image pasted anywhere in the form (screenshot or "Copy image") becomes the thumbnail.
  const onPasteImage = async (e: ClipboardEvent) => {
    const f = [...e.clipboardData.items].find(i => i.type.startsWith("image/"))?.getAsFile()
    if (f) { e.preventDefault(); set("image", await fileToDataUrl(f)) }
  }

  const reset = () => { source.current = ""; aiSeq.current++; setAiBusy(false); setAiNote(""); setItem(null); setVia(null); setWarn(""); setUrl(""); setAuto({}); setEdited(new Set()); setOptions({}); setPasted(""); lastRun.current = "" }
  const save = (e: FormEvent) => {
    e.preventDefault(); if (!item) return
    if (!item.title.trim()) { setWarn("Falta el titular."); return }
    const p: PressItem = { ...item, id: item.id || pressId(item), title: item.title.trim(), description: item.description?.trim() || undefined, addedAt: item.addedAt ?? new Date().toISOString().slice(0, 10) }
    if (savePressDraft(p)) { setSaved(getPressDrafts()); reset(); setNotice(`Guardado. Ya aparece en Medios › ${p.kind === "entrevista" ? "Entrevistas" : "Artículos"} con la etiqueta «Borrador».`) }
    else setNotice("Este navegador no permite guardar (¿modo privado?). Use «Descargar JSON».")
  }
  const editSaved = (s: PressItem) => {
    const { draft: _d, ...rest } = s // eslint-disable-line @typescript-eslint/no-unused-vars
    setItem(rest); setAuto({}); setOptions({ teaser: s.description }); setVia(null); setWarn(""); setNotice(""); setPasted("")
    setEdited(new Set(FIELDS.filter(k => s[k] !== undefined && s[k] !== "")))    // saved text is the admin's: a re-read only fills blanks
    setUrl(s.url); lastRun.current = source.current = normaliseUrl(s.url) ?? s.url
    document.getElementById("medios")?.scrollIntoView({ behavior: "smooth" })
  }
  const exportJson = () => {
    const list = getPressDrafts().map(({ draft: _d, ...rest }) => rest) // eslint-disable-line @typescript-eslint/no-unused-vars
    saveFile(`medios-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(list, null, 2))
  }
  const chip = (on: boolean) => cn("inline-flex cursor-pointer items-center gap-1.5 rounded-xs border px-2.5 py-1 text-[13px] font-medium", on ? "border-navy bg-navy text-white" : "border-line-strong bg-transparent text-ink")
  const SUMMARY_LABEL: Record<SummarySource, string> = { ia: "Resumen con IA (Claude)", "ia-texto": "Resumen con IA (Claude)", automatico: "Resumen automático (sin IA)", texto: "Resumen automático (sin IA)" }
  const SUMMARY_NOTE: Record<SummarySource, string> = {
    ia: "Redactado por Claude en español a partir del texto completo de la nota",
    "ia-texto": "Redactado por Claude en español a partir del texto pegado",
    automatico: "Frases clave del texto de la nota, en su idioma original",
    texto: "Frases clave del texto pegado, en su idioma original",
  }
  const isAi = options.summaryVia === "ia" || options.summaryVia === "ia-texto"
  const needsText = !!item && (!isAi || !!pasted)
  const blocked = via === "dominio" && item?.kind !== "entrevista"          // page couldn't be opened: pasting the text is the next step
  const pasteBox = (big: boolean) => (
    <textarea id={big ? "press-text" : undefined} rows={big ? 5 : 4} value={pasted} onChange={e => applyPastedText(e.target.value)}
      placeholder="En la página de la nota: Ctrl+A, Ctrl+C (en Mac ⌘A, ⌘C) y pegue aquí. Menús y anuncios se descartan solos."
      className={cn(field, "w-full text-sm", !big && "mt-2")} />
  )

  return (
    <section id="medios" className="grid scroll-mt-28 gap-5 border-t border-line pt-10">
      <div className="grid gap-1.5">
        <h2 className="m-0 text-2xl font-semibold tracking-tight">Agregar una nota de prensa o entrevista</h2>
        <p className="m-0 max-w-[70ch] text-ink-soft">Pegue el enlace de la nota: el titular, la imagen y un resumen se generan solos. Todo se puede editar, y lo que usted cambie se respeta aunque vuelva a leer la nota.</p>
      </div>

      <form onSubmit={e => { e.preventDefault(); run(url, true) }} className="flex flex-wrap gap-2">
        <label htmlFor="press-url" className="sr-only">Enlace de la nota</label>
        <div className="relative min-w-0 flex-1 basis-80">
          <Link2 size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft" />
          <input id="press-url" type="url" inputMode="url" placeholder="Pegue aquí el enlace, p. ej. https://oglobo.globo.com/…" value={url}
            onChange={e => setUrl(e.target.value)} onPaste={onPasteUrl} className={cn(field, "w-full pl-9")} />
        </div>
        <button type="submit" disabled={busy || !url.trim()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xs border-0 bg-navy px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-default disabled:opacity-50">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}{busy ? "Leyendo la nota…" : item ? "Volver a leer" : "Obtener vista previa"}
        </button>
        {item && <button type="button" onClick={reset} className="cursor-pointer rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink">Nueva nota</button>}
      </form>

      {busy && !item && (
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]" aria-hidden>
          <div className="grid h-72 animate-pulse content-start gap-3 border border-line bg-surface p-5">{[60, 90, 75, 40].map(w => <span key={w} className="h-4 bg-line" style={{ width: `${w}%` }} />)}</div>
          <div className="aspect-[1.91/1] animate-pulse bg-line" />
        </div>
      )}

      {(warn || (via && !busy)) && (
        <p className={cn("m-0 flex gap-2 border-l-[3px] px-3 py-2 text-sm", warn ? "border-signal bg-signal/10" : "border-[#1B6B3A] bg-[#1B6B3A]/8")}>
          {warn ? <TriangleAlert size={16} className="mt-0.5 flex-none text-[#A2461A]" /> : <Check size={16} className="mt-0.5 flex-none text-[#1B6B3A]" />}
          <span>{warn || (via && VIA[via])}
            {!warn && via === "sitio" && !options.summary && " · la página no dejó leer el texto completo; se usa la descripción del medio"}
            {!warn && options.aiTitle && " · titular y resumen escritos en español por Claude"}
            {!warn && edited.size > 0 && ` · se conservaron sus cambios (${edited.size} ${edited.size === 1 ? "campo" : "campos"})`}</span>
        </p>
      )}

      {item && blocked && (
        <section aria-labelledby="paso-texto" className="grid gap-3 border-2 border-gold bg-gold/10 p-4 md:p-5">
          <h3 id="paso-texto" className="m-0 flex items-center gap-2 text-lg font-semibold"><ClipboardPaste size={18} className="text-navy" />Siguiente paso: pegue el texto de la nota para el resumen</h3>
          <ol className="m-0 grid gap-2 pl-5 text-sm md:grid-cols-3 md:gap-4">
            <li><a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-navy">Abra la nota <ExternalLink size={13} /></a> en otra pestaña.</li>
            <li>Seleccione todo y copie: <b>Ctrl+A</b>, <b>Ctrl+C</b> (Mac: <b>⌘A</b>, <b>⌘C</b>).</li>
            <li>Pegue aquí. Claude escribe el titular y el resumen en español y los pone abajo.</li>
          </ol>
          {pasteBox(true)}
          <p className="m-0 flex items-center gap-1.5 text-[13px]">
            {aiBusy ? <><Loader2 size={13} className="animate-spin text-navy" />Claude está resumiendo la nota…</>
              : isAi ? <><Check size={13} className="text-[#1B6B3A]" />Resumen listo: revíselo abajo, en «Resumen».</>
              : options.summary && pasted ? <><Check size={13} className="text-[#1B6B3A]" />Resumen automático listo abajo.{aiNote && ` ${aiNote}`}</>
              : <span className="text-ink-soft">También puede pegar la foto de la nota con Ctrl+V para usarla como imagen.</span>}
          </p>
        </section>
      )}

      {item && (
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]" onPaste={onPasteImage}>
          <form onSubmit={save} className="grid content-start gap-4 border border-line bg-surface p-5">
            <div className="flex gap-2" role="radiogroup" aria-label="Tipo">
              {(["articulo", "entrevista"] as const).map(k => (
                <button key={k} type="button" role="radio" aria-checked={item.kind === k} onClick={() => set("kind", k)}
                  className={cn("cursor-pointer rounded-xs border px-3.5 py-1.5 text-sm font-medium", item.kind === k ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}>
                  {k === "articulo" ? "Artículo" : "Entrevista / video"}</button>))}
            </div>

            <div className="grid gap-1.5 text-sm font-medium">
              <span className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="press-title">Titular *</label>
                <span className="flex items-center gap-3">{restoreBtn("title")}
                  <button type="button" title="Mayúscula inicial, nombres propios, siglas y acentos"
                    onClick={() => set("title", fixTitle(item.title, { guessed: true, lang: item.lang ?? (item.country === "BR" ? "pt" : "es"), context: [item.description ?? "", pasted] }))}
                    className="cursor-pointer border-0 bg-transparent p-0 text-xs font-normal text-navy">Aa Corregir mayúsculas</button></span></span>
              {options.aiTitle && options.originalTitle && options.aiTitle !== options.originalTitle && (
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Origen del titular">
                  <button type="button" role="radio" aria-checked={item.title === options.aiTitle} onClick={() => set("title", options.aiTitle!)} className={chip(item.title === options.aiTitle)}><Sparkles size={13} />Titular en español (IA)</button>
                  <button type="button" role="radio" aria-checked={item.title === options.originalTitle} onClick={() => set("title", options.originalTitle!)} className={chip(item.title === options.originalTitle)}>Titular del medio</button>
                </div>)}
              <textarea id="press-title" rows={2} required value={item.title} onChange={e => set("title", e.target.value)} className={field} />
              {options.aiTitle && item.title === options.aiTitle && <span className="text-xs font-normal text-ink-soft">Redactado por Claude en español a partir de la nota. Original: «{options.originalTitle}».</span>}
            </div>

            <div className="grid gap-1.5 text-sm font-medium">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="press-summary">Resumen</label>
                <span className="flex items-center gap-3">{restoreBtn("description")}
                  <span className={cn("font-mono text-xs font-normal", (item.description?.length ?? 0) > 330 ? "text-[#A2461A]" : "text-ink-soft")}>{item.description?.length ?? 0}/330</span></span>
              </span>
              {(options.summary || options.teaser) && (
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Origen del resumen">
                  {options.summary && (
                    <button type="button" role="radio" aria-checked={item.description === options.summary} onClick={() => set("description", options.summary)} className={chip(item.description === options.summary)}>
                      <Sparkles size={13} />{SUMMARY_LABEL[options.summaryVia ?? "automatico"]}</button>)}
                  {options.teaser && options.teaser !== options.summary && (
                    <button type="button" role="radio" aria-checked={item.description === options.teaser} onClick={() => set("description", options.teaser)} className={chip(item.description === options.teaser)}>
                      Descripción del medio</button>)}
                </div>
              )}
              <textarea id="press-summary" rows={4} value={item.description ?? ""} onChange={e => set("description", e.target.value)} placeholder="Una o dos frases. Si queda vacío, la tarjeta muestra solo el titular." className={field} />
              {aiBusy && <span className="inline-flex items-center gap-1.5 text-xs font-normal text-navy"><Loader2 size={12} className="animate-spin" />Claude está resumiendo la nota en español…</span>}
              {options.summary && !aiBusy && (
                <span className="text-xs font-normal text-ink-soft">
                  {SUMMARY_NOTE[options.summaryVia ?? "automatico"]}
                  {options.words ? ` · ${options.words.toLocaleString("es-MX")} palabras leídas` : ""}. Revíselo antes de guardar.
                </span>
              )}
              {aiNote && !aiBusy && <span className="text-xs font-normal text-[#A2461A]">{aiNote}</span>}
              {options.summaryVia === "automatico" && options.aiConfigured === false && !aiNote && (
                <span className="text-xs font-normal text-[#A2461A]">La IA no está configurada en el servidor: agregue ANTHROPIC_API_KEY para que Claude escriba los resúmenes en español.</span>
              )}
              {needsText && !blocked && (
                <details open={!options.summary || !!pasted} className="group mt-1 border border-dashed border-line-strong px-3 py-2">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-navy"><ClipboardPaste size={14} />
                    {pasted ? "Texto pegado de la nota" : options.summary ? "Resumir con IA: pegue aquí el texto de la nota" : "¿Sin resumen? Pegue aquí el texto de la nota y Claude lo resume"}</summary>
                  {pasteBox(false)}
                </details>
              )}
            </div>

            <div className="grid gap-1.5 text-sm font-medium">
              <span className="flex flex-wrap items-center justify-between gap-2">Imagen{restoreBtn("image")}</span>
              <div className="flex gap-2">
                <input value={item.image?.startsWith("data:") ? "(imagen subida o pegada)" : item.image ?? ""} readOnly={item.image?.startsWith("data:")}
                  onChange={e => set("image", e.target.value || undefined)} placeholder="Se llena sola · también puede pegar una imagen (Ctrl+V)" className={cn(field, "min-w-0 flex-1")} />
                <input ref={fileInput} type="file" accept="image/*" className="sr-only"
                  onChange={async e => { const f = e.target.files?.[0]; if (f) set("image", await fileToDataUrl(f)); e.target.value = "" }} />
                <button type="button" onClick={() => fileInput.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-line-strong bg-transparent px-3 text-sm font-medium text-ink"><ImageUp size={15} />Subir</button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium">Medio
                <input value={item.outlet ?? ""} onChange={e => set("outlet", e.target.value)} className={field} /></label>
              <label className="grid gap-1.5 text-sm font-medium">País
                <select value={item.country ?? ""} onChange={e => set("country", e.target.value || undefined)} className={field}>
                  <option value="">Sin país</option>
                  {Object.entries(COUNTRY_NAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="grid gap-1.5 text-sm font-medium">Fecha
                <input type="date" value={item.published ?? ""} onChange={e => set("published", e.target.value || undefined)} className={field} /></label>
            </div>
            <label className="grid gap-1.5 text-sm font-medium">Autor (opcional)
              <input value={item.author ?? ""} onChange={e => set("author", e.target.value || undefined)} className={field} /></label>
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <button type="submit" className="inline-flex cursor-pointer items-center gap-2 rounded-xs border-0 bg-navy px-4 py-2.5 text-sm font-semibold text-white"><Save size={15} />Guardar en Medios</button>
              <button type="button" onClick={reset} className="cursor-pointer rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink">Descartar</button>
              <span className="text-xs text-ink-soft">Los cambios se guardan solos en este navegador mientras edita.</span>
            </div>
          </form>
          <div className="grid content-start gap-2 lg:sticky lg:top-28">
            <span className="font-mono text-xs uppercase tracking-wider text-ink-soft">Vista previa de la tarjeta</span>
            <PressCard p={{ ...item, title: item.title || "Titular de la nota" }} as="div" />
          </div>
        </div>
      )}

      {notice && <p className="m-0 inline-flex items-center gap-1.5 text-sm text-[#1B6B3A]"><Check size={15} />{notice}</p>}

      {saved.length > 0 && (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-lg font-semibold">Notas guardadas en este navegador ({saved.length})</h3>
            <button type="button" onClick={exportJson} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-3.5 py-2 text-sm font-medium text-ink"><Download size={15} />Descargar JSON para publicar</button>
          </div>
          <ul className="m-0 grid list-none border-t border-line p-0">
            {saved.map(s => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
                {s.image ? <img src={s.image} alt="" referrerPolicy="no-referrer" className="h-12 w-20 flex-none rounded-xs bg-night object-cover" /> : <span className="h-12 w-20 flex-none rounded-xs bg-night" />}
                <span className="grid min-w-0 flex-1 basis-60">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate font-medium text-navy">{s.title}</a>
                  <span className="text-xs text-ink-soft">{[s.outlet, s.country && COUNTRY_NAME[s.country], s.published, s.kind === "entrevista" ? "Entrevista" : "Artículo"].filter(Boolean).join(" · ")}</span>
                </span>
                <button type="button" onClick={() => editSaved(s)}
                  className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm text-ink"><Pencil size={14} />Editar</button>
                <button type="button" onClick={() => { removePressDraft(s.id); setSaved(getPressDrafts()) }}
                  className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm text-[#B3261E]"><Trash2 size={14} />Eliminar</button>
              </li>))}
          </ul>
          <p className="m-0 flex gap-2 text-[13px] text-ink-soft"><Info size={15} className="mt-0.5 flex-none" />
            Las notas guardadas se ven en <Link to="/medios/articulos" className="text-navy">Medios</Link> solo en este navegador. Para publicarlas para todos, envíe el JSON al equipo web.</p>
        </div>
      )}
    </section>
  )
}
