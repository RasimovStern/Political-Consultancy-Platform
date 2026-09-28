import { useCallback, useEffect, useMemo, useState, type DragEvent } from "react"
import { Link } from "react-router-dom"
import { AlertTriangle, Check, CheckCircle2, Download, FileSpreadsheet, FileText, Save, Trash2, Upload, X, XCircle } from "lucide-react"
import { Hero } from "@/components/hero"
import { Container } from "@/components/layout"
import { PollBody } from "@/pages/poll-detail"
import { FORM_FIELDS, importSurvey, looksLikePoll, type ImportResult, type SheetIn } from "@/lib/survey-import"
import { parseQuestionnaire, type Questionnaire } from "@/lib/questionnaire"
import { PressAdmin } from "@/components/press-admin"
import { applyEdits, blockLabels, MX_STATES, type BlockEdit, type PollEdits } from "@/lib/poll-edits"
import { getDrafts, removeDraft, saveDraft } from "@/content/drafts"
import type { Block } from "@/content/types"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"
import { readDocx } from "@/lib/docx"
import { saveFile, saveUrl } from "@/lib/save-file"
import tplResultados from "@/assets/templates/plantilla-tabla-de-resultados.xlsx?url"
import tplBase from "@/assets/templates/plantilla-base-de-entrevistas.xlsx?url"

const MAX_MB = 70
const field = "w-full rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-[15px] font-normal text-ink"
const failed = (where: string, message: string): ImportResult => ({ poll: null, issues: [{ level: "error", where, message }], stats: { questions: 0, sections: 0, format: null }, fields: {} })

const CHART: Record<Block["kind"], string> = {
  "party-bars": "Barras por partido", "party-hbars": "Barras por partido", careos: "Careos", rank: "Ranking", split: "Barra dividida",
  balance: "Positiva / negativa", dist: "Barras", stack: "Barras apiladas", profile: "Perfil de la muestra",
}
const HINT: Partial<Record<(typeof FORM_FIELDS)[number], string>> = {
  "Título": "Se arma solo: Encuesta Estado | Mes Año", "Titular": "La frase principal de la encuesta", "Fuente": "Olivares Plata Consultores",
  "Fecha de levantamiento": "Ej. 20 al 24 de septiembre de 2026", "Tamaño de muestra": "Ej. 1,000", "Margen de error": "Ej. 3.1 (en %)",
  "Nivel de confianza": "Ej. 95", "Método": "Ej. Telefónica", "Población objetivo": "Ej. Mayores de 18 años con teléfono", "Informe PDF": "Enlace al PDF (opcional)",
}

/**
 * /admin: the team uploads a survey in one of the two fixed formats and completes a form; the site draws the charts.
 * Everything happens in the browser; nothing is sent anywhere and nothing is published until the JSON is handed to the web team.
 * NOTE: protect this route at the host (e.g. a Netlify/Cloudflare Access password) before launch.
 */
export function AdminPage() {
  const [result, setResult] = useState<ImportResult | null>(null)
  const [sheets, setSheets] = useState<SheetIn[] | null>(null)
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [edits, setEdits] = useState<PollEdits>({})
  const [fileName, setFileName] = useState("")
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [notice, setNotice] = useState("")
  const [drafts, setDrafts] = useState(getDrafts)

  const load = useCallback(async (file: File | undefined, q: Questionnaire | null) => {
    if (!file) return
    setNotice(""); setEdits({}); setSheets(null); setFileName(file.name)
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) { setResult(failed("Archivo", "Use Excel (.xlsx o .xls) o CSV, y si quiere el cuestionario en Word (.docx).")); return }
    if (file.size > MAX_MB * 1048576) { setResult(failed("Archivo", `El archivo pesa ${(file.size / 1048576).toFixed(1)} MB; el máximo es ${MAX_MB} MB.`)); return }
    setBusy(true)
    try {
      const { readSpreadsheet } = await import("@/lib/read-spreadsheet")   // SheetJS loads only on this page
      const read = await readSpreadsheet(file)
      if (!looksLikePoll(read)) { setResult(failed("Formato", "El archivo no tiene ninguno de los dos formatos: una base con una fila por entrevista (columnas P1, P2…) o una tabla de resultados (columnas Pregunta, Opción y %). Descargue una plantilla para ver la estructura.")); return }
      const r = importSurvey(read, {}, file.name, q ?? undefined)
      setSheets(read); setResult(r); setForm(r.fields)
    } catch (e) {
      setResult(failed("Archivo", `No se pudo leer el archivo (${(e as Error).message || "error desconocido"}). ¿Está dañado o protegido con contraseña?`))
    } finally { setBusy(false) }
  }, [])

  // Re-read with the form values (short delay so typing stays smooth).
  useEffect(() => {
    if (!sheets) return
    const t = setTimeout(() => setResult(importSurvey(sheets, form, fileName, questionnaire ?? undefined)), 250)
    return () => clearTimeout(t)
  }, [form, sheets, fileName, questionnaire])

  const handleFiles = async (files: File[]) => {
    const doc = files.find(f => /\.docx$/i.test(f.name)), data = files.find(f => !/\.docx$/i.test(f.name))
    let q = questionnaire
    if (doc) {
      try { q = parseQuestionnaire(await readDocx(await doc.arrayBuffer()), doc.name); setQuestionnaire(q) }
      catch (e) { setResult(failed(doc.name, `No se pudo leer el cuestionario: ${(e as Error).message}`)); return }
    }
    if (data) await load(data, q)
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); handleFiles([...e.dataTransfer.files]) }

  const poll = useMemo(() => (result?.poll ? applyEdits(result.poll, edits) : null), [result, edits])
  const errors = result?.issues.filter(i => i.level === "error") ?? []
  const warnings = result?.issues.filter(i => i.level === "warning") ?? []
  const setEdit = (id: string, e: Partial<BlockEdit>) => setEdits(x => ({ ...x, [id]: { ...x[id], ...e } }))

  const save = () => {
    if (!poll) return
    setNotice(saveDraft(poll, fileName) ? "Borrador guardado. Ya aparece en Encuestas con la etiqueta «Borrador»." : "Este navegador no permite guardar (modo privado).")
    setDrafts(getDrafts())
  }

  return (
    <>
      <Hero eyebrow="Solo personal" title="Administración" />
      <Container className="grid gap-10 py-12">
        <nav aria-label="Herramientas" className="-mb-4 flex flex-wrap gap-2 text-sm">
          {[["encuesta", "Subir una encuesta"], ["medios", "Agregar nota de prensa"]].map(([id, l]) => (
            <a key={id} href={`#${id}`} onClick={e => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }) }}
              className="rounded-xs border border-line-strong px-3 py-1.5 font-medium text-ink no-underline hover:border-ink">{l}</a>))}
        </nav>

        {/* 1 · Upload */}
        <div id="encuesta" className="grid scroll-mt-28 gap-6 lg:grid-cols-[1fr_1.4fr]">
          <section className="grid content-start gap-4">
            <h2 className="m-0 text-2xl font-semibold tracking-tight">Subir una encuesta</h2>
            <p className="m-0 text-ink-soft">Se aceptan dos formatos. Descargue la plantilla para ver las columnas.</p>
            <div className="grid gap-2">
              {[
                [tplBase, "plantilla-base-de-entrevistas.xlsx", "Base de entrevistas", "Una fila por entrevista: P1, P2…, P4A/P4B, P1_COD, POND, SEXO, EDAD. El sitio calcula los %. Como BASE_TEL_SLP_SEP2026."],
                [tplResultados, "plantilla-tabla-de-resultados.xlsx", "Tabla de resultados", "Una fila por respuesta con su %: Pregunta, Opción, %."],
              ].map(([url, name, title, text]) => (
                <a key={name} href={url} download={name} onClick={e => { e.preventDefault(); saveUrl(name, url) }}
                  className="flex items-start gap-3 border border-line bg-surface p-3 text-ink no-underline hover:border-ink">
                  <FileSpreadsheet size={18} className="mt-0.5 flex-none text-navy" />
                  <span className="grid gap-0.5"><b className="text-sm">{title}</b><span className="text-[13px] text-ink-soft">{text}</span></span>
                </a>))}
            </div>
          </section>

          <label onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
            className={cn("grid min-h-64 cursor-pointer place-items-center border-2 border-dashed bg-surface p-8 text-center transition-colors",
              drag ? "border-navy bg-navy/5" : "border-line-strong hover:border-ink")}>
            <input type="file" multiple accept=".xlsx,.xls,.csv,.docx" className="sr-only" onChange={e => { handleFiles([...(e.target.files ?? [])]); e.target.value = "" }} />
            <span className="grid justify-items-center gap-3">
              <Upload size={28} className="text-navy" />
              <span className="text-lg font-semibold">{busy ? "Leyendo el archivo…" : "Arrastre aquí el Excel o CSV (y, si lo tiene, el cuestionario en Word), o haga clic"}</span>
              <span className="text-sm text-ink-soft">.xlsx · .xls · .csv · .docx · máximo {MAX_MB} MB · los archivos no salen de su computadora</span>
              {fileName && !busy && <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium"><FileSpreadsheet size={15} />{fileName}</span>}
            </span>
          </label>
        </div>

        {questionnaire && (
          <p className="-mt-4 m-0 flex flex-wrap items-center gap-2 text-sm">
            <FileText size={16} className="text-navy" /><b>{questionnaire.fileName}</b>
            {result?.match && <span className="text-ink-soft">· {result.match.matched} de {result.match.total} preguntas encontradas en la base</span>}
            <button type="button" onClick={() => setQuestionnaire(null)} className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-ink-soft"><X size={14} />Quitar</button>
          </p>
        )}

        {result && errors.length > 0 && <Issues list={errors} />}

        {/* 2 · Survey data */}
        {result && sheets && (
          <section aria-labelledby="datos-h" className="grid gap-5 border border-line bg-surface p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="datos-h" className="m-0 text-xl font-semibold">Datos de la encuesta</h3>
              <span className="text-sm text-ink-soft">
                {result.stats.format === "datos" ? `Base de entrevistas · ${result.stats.respondents?.toLocaleString("es-MX")} entrevistas` : "Tabla de resultados"} · {result.stats.questions} preguntas
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FORM_FIELDS.map(k => (
                <label key={k} className={cn("grid content-start gap-1.5 text-sm font-medium", (k === "Titular" || k === "Título") && "sm:col-span-2 lg:col-span-3")}>
                  {k}{k === "Estado" || k === "Fecha de publicación" ? " *" : ""}
                  {k === "Estado" ? (
                    <select value={form[k] ?? ""} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className={field}>
                      <option value="">Elija un estado</option>
                      {[...new Set([...MX_STATES, ...(form[k] && !MX_STATES.includes(form[k]) ? [form[k]] : [])])].map(s => <option key={s}>{s}</option>)}
                    </select>
                  ) : k === "Tema" ? (
                    <select value={form[k] ?? "Electoral"} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className={field}>
                      {["Electoral", "Aprobación", "Agenda pública"].map(s => <option key={s}>{s}</option>)}
                    </select>
                  ) : (
                    <input type={k === "Fecha de publicación" ? "date" : "text"} value={form[k] ?? ""} placeholder={HINT[k]}
                      onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className={field} />
                  )}
                </label>))}
            </div>
          </section>
        )}

        {/* 3 · Questions */}
        {result?.poll && (
          <section aria-labelledby="preg-h" className="grid gap-4">
            <div className="grid gap-1">
              <h3 id="preg-h" className="m-0 text-xl font-semibold">Preguntas</h3>
              <p className="m-0 text-sm text-ink-soft">Desmarque las que no quiera publicar. Puede cambiar el texto de cada pregunta y el nombre de sus respuestas.</p>
            </div>
            <ol className="m-0 grid list-none border-t border-line p-0">
              {result.poll.sections.flatMap(s => s.blocks.map(b => ({ s: s.title, b }))).map(({ s, b }) => {
                const e = edits[b.id] ?? {}, labels = blockLabels(b)
                return (
                  <li key={b.id} className={cn("grid gap-2 border-b border-line py-4 sm:grid-cols-[auto_1fr] sm:gap-x-4", e.hidden && "opacity-55")}>
                    <input type="checkbox" checked={!e.hidden} onChange={x => setEdit(b.id, { hidden: !x.target.checked })} aria-label={`Publicar ${b.question}`} className="mt-3 size-4 accent-navy" />
                    <div className="grid gap-2">
                      <span className="font-mono text-xs uppercase tracking-[.08em] text-ink-soft">{s} · {CHART[b.kind]}</span>
                      <input value={e.question ?? b.question} onChange={x => setEdit(b.id, { question: x.target.value })} disabled={e.hidden} className={field} aria-label="Texto de la pregunta" />
                      {labels.length > 0 && !e.hidden && (
                        <details className="text-sm">
                          <summary className="cursor-pointer text-navy">Respuestas ({labels.length})</summary>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {labels.map(l => {
                              const ex = result.examples?.[b.id]?.[l]
                              return (
                                <div key={l} className="grid content-start gap-1">
                                  <input value={e.labels?.[l] ?? l} aria-label={`Respuesta ${l}`}
                                    onChange={x => setEdit(b.id, { labels: { ...e.labels, [l]: x.target.value } })} className={cn(field, "py-2 text-sm")} />
                                  {ex?.length ? <span className="text-xs text-ink-soft">Respuestas: {ex.map(v => `«${v}»`).join(", ")}</span> : null}
                                </div>)
                            })}
                          </div>
                        </details>
                      )}
                    </div>
                  </li>)
              })}
            </ol>
          </section>
        )}

        {/* 4 · Save */}
        {result && sheets && (
          <section className="grid gap-3">
            {warnings.length > 0 && <Issues list={warnings} />}
            <div className="flex flex-wrap items-center gap-3">
              {poll ? (
                <>
                  <span className="inline-flex items-center gap-2 font-semibold text-[#1B6B3A]"><CheckCircle2 size={18} />Lista para revisar</span>
                  <button type="button" onClick={save} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border-0 bg-navy px-4 py-2.5 text-sm font-semibold text-white"><Save size={15} />Guardar borrador y ver en Encuestas</button>
                  <button type="button" onClick={() => saveFile(`${poll.slug}.json`, JSON.stringify(poll, null, 2))} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink"><Download size={15} />Descargar JSON para publicar</button>
                </>
              ) : <span className="inline-flex items-center gap-2 font-semibold text-[#B3261E]"><XCircle size={18} />Complete los campos marcados con * para continuar</span>}
              {notice && <span className="inline-flex items-center gap-1.5 text-sm text-[#1B6B3A]"><Check size={15} />{notice}</span>}
            </div>
          </section>
        )}

        <PressAdmin />

        {drafts.length > 0 && (
          <section className="grid gap-3">
            <h2 className="m-0 text-lg font-semibold">Borradores en este navegador</h2>
            <ul className="m-0 grid list-none gap-0 border-t border-line p-0">
              {drafts.map(d => (
                <li key={d.slug} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
                  <span className="grid"><Link to={`/encuestas/${d.slug}`} className="font-medium text-navy">{d.title}</Link>
                    <span className="text-xs text-ink-soft">{d.fileName} · {date(d.importedAt.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span></span>
                  <button type="button" onClick={() => { removeDraft(d.slug); setDrafts(getDrafts()) }}
                    className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm text-[#B3261E]"><Trash2 size={14} />Eliminar</button>
                </li>))}
            </ul>
          </section>
        )}
      </Container>

      {/* 5 · Preview, exactly as the public page */}
      {poll && (
        <section aria-label="Vista previa" className="border-t-4 border-gold bg-ground">
          <Container className="flex flex-wrap items-baseline justify-between gap-3 pt-10">
            <h2 className="m-0 text-2xl font-semibold tracking-tight">Vista previa: {poll.title}</h2>
            <span className="text-sm text-ink-soft">/encuestas/{poll.slug}</span>
          </Container>
          <PollBody poll={poll} preview />
        </section>
      )}
    </>
  )
}

function Issues({ list }: { list: ImportResult["issues"] }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {list.map((i, k) => (
        <li key={k} className={cn("flex gap-2.5 border-l-[3px] px-3 py-2 text-sm", i.level === "error" ? "border-[#B3261E] bg-[#B3261E]/6" : "border-signal bg-signal/10")}>
          {i.level === "error" ? <XCircle size={16} className="mt-0.5 flex-none text-[#B3261E]" /> : <AlertTriangle size={16} className="mt-0.5 flex-none text-[#A2461A]" />}
          <span><b>{i.where}:</b> {i.message}</span>
        </li>))}
    </ul>
  )
}
