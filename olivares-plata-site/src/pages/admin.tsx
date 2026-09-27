import { useCallback, useEffect, useRef, useState, type DragEvent } from "react"
import { Link, useLocation } from "react-router-dom"
import { AlertTriangle, Check, CheckCircle2, Copy, Download, FileSpreadsheet, Info, Save, Trash2, Upload, XCircle } from "lucide-react"
import { Hero } from "@/components/hero"
import { Container } from "@/components/layout"
import { PollBody } from "@/pages/poll-detail"
import { importSurvey, looksLikePoll, type ImportResult, type SheetIn } from "@/lib/survey-import"
import { importDataset, type DatasetResult } from "@/lib/dataset-import"
import { DatasetExplorer } from "@/components/dataset-explorer"
import { WikiLookup } from "@/components/wiki-lookup"
import { SurveyReading } from "@/components/survey-reading"
import { QuestionnaireCard } from "@/components/questionnaire-card"
import { parseQuestionnaire, type Questionnaire } from "@/lib/questionnaire"
import { PressAdmin } from "@/components/press-admin"
import { ElectionExplorer } from "@/components/election-explorer"
import { understand, type Schema } from "@/lib/dataset-schema"
import { getDrafts, removeDraft, saveDraft } from "@/content/drafts"
import { date } from "@/lib/format"
import { cn } from "@/lib/utils"
import { readDocx } from "@/lib/docx"
import { saveFile, saveUrl } from "@/lib/save-file"
import tplResultados from "@/assets/templates/plantilla-encuesta-resultados.xlsx?url"
import tplMicrodatos from "@/assets/templates/plantilla-encuesta-microdatos.xlsx?url"

const MAX_MB = 70

/**
 * /admin: surveyors upload an Excel file and get the charts automatically.
 * Everything happens in the browser. Nothing is sent to a server and nothing is published
 * until a developer (or, later, a CMS) adds the exported JSON to the site's content.
 * NOTE: protect this route at the host (e.g. Netlify/Cloudflare Access password) before launch.
 */
export function AdminPage() {
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dataset, setDataset] = useState<DatasetResult | null>(null)
  const [schema, setSchema] = useState<Schema | null>(null)
  const [sheets, setSheets] = useState<SheetIn[] | null>(null)
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null)
  const [fileName, setFileName] = useState("")
  const [busy, setBusy] = useState(false)
  const [fileSize, setFileSize] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {                                   // seconds counter while a big file is read
    if (!busy) return
    setElapsed(0); const t0 = Date.now(); const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500)
    return () => clearInterval(id)
  }, [busy])
  const [drag, setDrag] = useState(false)
  const [notice, setNotice] = useState("")
  const [drafts, setDrafts] = useState(getDrafts)
  const input = useRef<HTMLInputElement>(null)
  const { hash } = useLocation()
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 80) }, [hash])

  const handle = useCallback(async (file: File | undefined, q: Questionnaire | null = null) => {
    if (!file) return
    setNotice("")
    setDataset(null); setSchema(null); setSheets(null); setOverrides({})
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setResult({ poll: null, issues: [{ level: "error", where: "Archivo", message: `Formato no admitido. Use Excel (.xlsx o .xls), CSV (.csv) o un cuestionario de Word (.docx).${/\.doc$/i.test(file.name) ? " Este es un Word antiguo (.doc): ábralo y guárdelo como .docx." : " Si es .ods o .numbers, guárdelo como .xlsx."}` }], stats: { questions: 0, sections: 0, format: null } })
      setFileName(file.name); return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setResult({ poll: null, issues: [{ level: "error", where: "Archivo", message: `El archivo pesa ${(file.size / 1048576).toLocaleString("es-MX", { maximumFractionDigits: 1 })} MB; el máximo es ${MAX_MB} MB. Si es un CSV muy grande, quite columnas que no se van a graficar.` }], stats: { questions: 0, sections: 0, format: null } })
      setFileName(file.name); return
    }
    setBusy(true); setFileName(file.name); setFileSize(file.size)
    try {
      const { readSpreadsheet } = await import("@/lib/read-spreadsheet")   // SheetJS loads only on this page
      const read = await readSpreadsheet(file)
      setSheets(read)
      if (looksLikePoll(read)) setResult(importSurvey(read, {}, file.name, q ?? undefined))
      else {
        // Understand the file first: election results get the election explorer; other tables the general one.
        setResult(null)
        const sc = understand(read)
        if (sc && sc.kind !== "table") setSchema(sc)
        else setDataset(importDataset(read))
      }
    } catch (e) {
      const msg = (e as Error).message || ""
      const oom = /memory|allocation|out of|heap|RangeError/i.test(msg) || (!msg && file.size > 30 * 1048576)
      setResult({ poll: null, issues: [{ level: "error", where: "Archivo", message: oom
        ? `El navegador se quedó sin memoria al abrir este Excel de ${(file.size / 1048576).toFixed(0)} MB. Guárdelo como CSV (Archivo → Guardar como → CSV UTF-8) y súbalo de nuevo: los CSV grandes se leen mucho más rápido.`
        : `No se pudo leer el archivo (${msg}). ¿Está dañado o protegido con contraseña?` }], stats: { questions: 0, sections: 0, format: null } })
    } finally { setBusy(false) }
  }, [])

  /** Excel/CSV and Word questionnaires can arrive together or one after the other, in either order. */
  const handleFiles = async (files: File[]) => {
    const doc = files.find(f => /\.docx$/i.test(f.name)), data = files.find(f => /\.(xlsx|xls|csv)$/i.test(f.name))
    let q = questionnaire
    if (doc) {
      try { q = parseQuestionnaire(await readDocx(await doc.arrayBuffer()), doc.name); setQuestionnaire(q) }
      catch (e) { setResult({ poll: null, issues: [{ level: "error", where: doc.name, message: `No se pudo leer el cuestionario: ${(e as Error).message}` }], stats: { questions: 0, sections: 0, format: null } }); return }
    }
    if (data) return handle(data, q)
    if (doc) { if (sheets && result?.reading) setResult(importSurvey(sheets, overrides, fileName, q ?? undefined)); return }
    if (files[0]) handle(files[0], q)
  }
  const removeQuestionnaire = () => { setQuestionnaire(null); if (sheets && result?.reading) setResult(importSurvey(sheets, overrides, fileName)) }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); handleFiles([...e.dataTransfer.files]) }
  const errors = result?.issues.filter(i => i.level === "error") ?? []
  const warnings = result?.issues.filter(i => i.level === "warning") ?? []
  const json = result?.poll ? JSON.stringify(result.poll, null, 2) : ""

  const copyJson = async () => {
    try { await navigator.clipboard.writeText(json); setNotice("JSON copiado al portapapeles.") }
    catch { setNotice("No se pudo copiar automáticamente. Use «Descargar JSON».") }
  }
  const downloadJson = () => { saveFile(`${result!.poll!.slug}.json`, json) }
  const save = () => {
    if (!result?.poll) return
    setNotice(saveDraft(result.poll, fileName) ? "Borrador guardado en este navegador. Ya aparece en Encuestas con la etiqueta «Borrador»." : "Este navegador no permite guardar borradores (modo privado).")
    setDrafts(getDrafts())
  }

  return (
    <>
      <Hero eyebrow="Solo personal" title="Administración" />
      <Container className="grid gap-10 py-12">
        <nav aria-label="Herramientas" className="-mb-4 flex flex-wrap gap-2 text-sm">
          {[["encuesta", "Subir una encuesta (Excel)"], ["medios", "Agregar nota de prensa"], ["wikipedia", "Consultar Wikipedia"]].map(([id, l]) => (
            <a key={id} href={`#${id}`} onClick={e => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }) }}
              className="rounded-xs border border-line-strong px-3 py-1.5 font-medium text-ink no-underline hover:border-ink">{l}</a>))}
        </nav>
        {/* Step 1 + 2 */}
        <div id="encuesta" className="grid scroll-mt-28 gap-6 lg:grid-cols-[1fr_1.4fr]">
          <section className="grid content-start gap-4">
            <h2 className="m-0 text-2xl font-semibold tracking-tight">Subir una encuesta</h2>
            <p className="m-0 text-ink-soft">Suba el Excel de la encuesta y el sitio genera las gráficas automáticamente. Primero verá una vista previa con avisos; nada se publica solo.</p>
            <div className="grid gap-2 border-t border-line pt-4">
              <span className="text-sm font-semibold">Plantillas</span>
              <a href={tplResultados} download="plantilla-encuesta-resultados.xlsx" onClick={e => { e.preventDefault(); saveUrl("plantilla-encuesta-resultados.xlsx", tplResultados) }} className="flex items-start gap-3 border border-line bg-surface p-3 text-ink no-underline hover:border-ink">
                <FileSpreadsheet size={18} className="mt-0.5 flex-none text-navy" />
                <span className="grid gap-0.5"><b className="text-sm">Resultados agregados</b><span className="text-[13px] text-ink-soft">Una fila por opción, con su %. Lo más común.</span></span>
              </a>
              <p className="m-0 text-[13px] text-ink-soft">También acepta <b>.xls</b> y <b>.csv</b> con las mismas columnas, y tablas de datos generales (por ejemplo del Banco Mundial o INEGI), que se convierten en gráficas de evolución o ranking.</p>
              <a href={tplMicrodatos} download="plantilla-encuesta-microdatos.xlsx" onClick={e => { e.preventDefault(); saveUrl("plantilla-encuesta-microdatos.xlsx", tplMicrodatos) }} className="flex items-start gap-3 border border-line bg-surface p-3 text-ink no-underline hover:border-ink">
                <FileSpreadsheet size={18} className="mt-0.5 flex-none text-navy" />
                <span className="grid gap-0.5"><b className="text-sm">Microdatos</b><span className="text-[13px] text-ink-soft">Una fila por entrevista; el sitio calcula los % ponderados.</span></span>
              </a>
            </div>
          </section>

          <label
            onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
            className={cn("grid min-h-64 cursor-pointer place-items-center border-2 border-dashed bg-surface p-8 text-center transition-colors",
              drag ? "border-navy bg-navy/5" : "border-line-strong hover:border-ink")}>
            <input ref={input} id="excel" type="file" multiple accept=".xlsx,.xls,.csv,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" className="sr-only"
              onChange={e => { handleFiles([...(e.target.files ?? [])]); e.target.value = "" }} />
            <span className="grid justify-items-center gap-3">
              <Upload size={28} className="text-navy" />
              <span className="text-lg font-semibold">{busy ? `Leyendo el archivo${fileSize > 5 * 1048576 ? ` (${(fileSize / 1048576).toLocaleString("es-MX", { maximumFractionDigits: 0 })} MB, puede tardar unos segundos)` : ""}…` : "Arrastre aquí el Excel o CSV, y si lo tiene el cuestionario en Word, o haga clic para elegirlos"}</span>
              <span className="text-sm text-ink-soft">Excel (.xlsx, .xls), CSV o cuestionario Word (.docx) · máximo {MAX_MB} MB · los archivos no salen de su computadora</span>
              {busy && <span className="font-mono text-sm tabular-nums text-navy">{elapsed} s</span>}
              {busy && /\.xlsx?$/i.test(fileName) && fileSize > 30 * 1048576 && (
                <span className="max-w-md text-[13px] text-[#A2461A]">Excel grande: puede tardar más de un minuto. Si su computadora tiene poca memoria, es mejor guardarlo como CSV.</span>)}
              {fileName && !busy && <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium"><FileSpreadsheet size={15} />{fileName}</span>}
            </span>
          </label>
        </div>

        {/* Step 3: report */}
        {result && (
          <section aria-live="polite" className="grid gap-4 border border-line bg-surface p-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {errors.length ? (
                <span className="inline-flex items-center gap-2 text-lg font-semibold text-[#B3261E]"><XCircle size={20} />No se puede importar: {errors.length} {errors.length === 1 ? "error" : "errores"}</span>
              ) : (
                <span className="inline-flex items-center gap-2 text-lg font-semibold text-[#1B6B3A]"><CheckCircle2 size={20} />Listo para revisar</span>
              )}
              {result.stats.format && <span className="text-sm text-ink-soft">
                Formato: {result.stats.format === "resultados" ? "resultados agregados" : `microdatos (${result.stats.respondents?.toLocaleString("es-MX")} entrevistas)`} ·{" "}
                {result.stats.questions} {result.stats.questions === 1 ? "pregunta" : "preguntas"} en {result.stats.sections} {result.stats.sections === 1 ? "sección" : "secciones"}</span>}
            </div>
            {(errors.length > 0 || warnings.length > 0) && (
              <ul className="m-0 grid list-none gap-2 p-0">
                {[...errors, ...warnings].map((i, k) => (
                  <li key={k} className={cn("flex gap-2.5 border-l-[3px] px-3 py-2 text-sm", i.level === "error" ? "border-[#B3261E] bg-[#B3261E]/6" : "border-signal bg-signal/10")}>
                    {i.level === "error" ? <XCircle size={16} className="mt-0.5 flex-none text-[#B3261E]" /> : <AlertTriangle size={16} className="mt-0.5 flex-none text-[#A2461A]" />}
                    <span><b>{i.where}:</b> {i.message}</span>
                  </li>))}
              </ul>
            )}
            {result.poll && (
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <button type="button" onClick={save} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border-0 bg-navy px-4 py-2.5 text-sm font-semibold text-white"><Save size={15} />Guardar borrador y ver en Encuestas</button>
                <button type="button" onClick={copyJson} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink"><Copy size={15} />Copiar JSON</button>
                <button type="button" onClick={downloadJson} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink"><Download size={15} />Descargar JSON</button>
                {notice && <span className="inline-flex items-center gap-1.5 text-sm text-[#1B6B3A]"><Check size={15} />{notice}</span>}
              </div>
            )}
            <p className="m-0 flex gap-2 text-[13px] text-ink-soft"><Info size={15} className="mt-0.5 flex-none" />
              Para publicar: envíe el JSON al equipo web (o, más adelante, publíquelo desde el gestor de contenidos). El borrador solo existe en este navegador.</p>
          </section>
        )}

        {/* What the interpreter understood from a raw interview base */}
        {questionnaire && <QuestionnaireCard key={questionnaire.fileName + (result?.match ? ":base" : "")} q={questionnaire} match={result?.match} onRemove={removeQuestionnaire} />}
        {result?.reading && <SurveyReading key={fileName} reading={result.reading} fileName={fileName} datos={sheets?.find(s => s.sheet === result.reading!.sheet)} />}

        {/* Ficha form: CSV files (no sheets) or Excel files without a «Ficha» sheet */}
        {result && sheets && result.issues.some(i => i.where === "Ficha" && i.level === "error") && (
          <form className="grid gap-4 border border-line bg-surface p-6"
            onSubmit={e => { e.preventDefault(); setResult(importSurvey(sheets, overrides, fileName, questionnaire ?? undefined)) }}>
            <div className="grid gap-1">
              <h3 className="m-0 text-lg font-semibold">Complete los datos de la encuesta</h3>
              <p className="m-0 text-sm text-ink-soft">El archivo tiene los resultados pero no la hoja «Ficha» (un CSV no puede tener hojas). Escriba aquí lo mínimo:</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[["Estado", "text", "Ej. Sonora", true], ["Fecha de publicación", "date", "", true], ["Título", "text", "Opcional", false], ["Titular", "text", "Frase principal (opcional)", false], ["Fuente", "text", "Olivares Plata Consultores", false]].map(([k, t, ph, req]) => (
                <label key={k as string} className="grid gap-1.5 text-sm font-medium">{k as string}{req ? " *" : ""}
                  <input type={t as string} placeholder={ph as string} required={req as boolean} value={overrides[k as string] ?? ""}
                    onChange={e => setOverrides(o => ({ ...o, [k as string]: e.target.value }))}
                    className="rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-[15px] font-normal text-ink" />
                </label>))}
            </div>
            <button type="submit" className="w-fit cursor-pointer rounded-xs border-0 bg-navy px-5 py-2.5 text-sm font-semibold text-white">Aplicar y revisar de nuevo</button>
          </form>
        )}

        {/* General data tables (World Bank, INEGI, CONAPO…) */}
        {schema && <ElectionExplorer key={fileName} schema={schema} fileName={fileName} />}
        {dataset && <DatasetExplorer key={fileName} result={dataset} fileName={fileName} />}

        <PressAdmin />

        <WikiLookup />

        {/* Drafts */}
        {drafts.length > 0 && (
          <section className="grid gap-3">
            <h2 className="m-0 text-lg font-semibold">Borradores en este navegador</h2>
            <ul className="m-0 grid list-none gap-0 border-t border-line p-0">
              {drafts.map(d => (
                <li key={d.slug} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
                  <span className="grid"><Link to={`/encuestas/${d.slug}`} className="font-medium text-navy">{d.title}</Link>
                    <span className="text-xs text-ink-soft">{d.fileName} · importado {date(d.importedAt.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span></span>
                  <button type="button" onClick={() => { removeDraft(d.slug); setDrafts(getDrafts()) }}
                    className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm text-[#B3261E]"><Trash2 size={14} />Eliminar</button>
                </li>))}
            </ul>
          </section>
        )}
      </Container>

      {/* Step 4: preview, rendered exactly as the public page */}
      {result?.poll && (
        <section aria-label="Vista previa" className="border-t-4 border-gold bg-ground">
          <Container className="flex flex-wrap items-baseline justify-between gap-3 pt-10">
            <h2 className="m-0 text-2xl font-semibold tracking-tight">Vista previa: {result.poll.title}</h2>
            <span className="text-sm text-ink-soft">Así se verá la página pública · /encuestas/{result.poll.slug}</span>
          </Container>
          <PollBody poll={result.poll} preview />
        </section>
      )}
    </>
  )
}
