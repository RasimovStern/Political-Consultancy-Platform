import { useRef, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { Check, Download, ImageUp, Pencil, Save, Trash2, X } from "lucide-react"
import { PressCard } from "@/components/press-card"
import { getPressDrafts, pressId, removePressDraft, savePressDraft, type PressItem } from "@/content/press"
import { saveFile } from "@/lib/save-file"
import { cn } from "@/lib/utils"

const field = "rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-[15px] font-normal text-ink"
const EMPTY: PressItem = { id: "", kind: "articulo", url: "", title: "" }

const fileToDataUrl = (f: File) => new Promise<string>((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = fail; r.readAsDataURL(f) })

/**
 * Admin · Medios: a plain form. Everything is typed by the team; nothing is fetched from the web.
 * Saved items show in Medios in this browser; «Descargar JSON» hands them to the web team to publish.
 */
export function PressAdmin() {
  const [item, setItem] = useState<PressItem>(EMPTY)
  const [saved, setSaved] = useState(getPressDrafts)
  const [notice, setNotice] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)
  const set = <K extends keyof PressItem>(k: K, v: PressItem[K]) => { setNotice(""); setItem(i => ({ ...i, [k]: v })) }

  const save = (e: FormEvent) => {
    e.preventDefault()
    const out: PressItem = { ...item, title: item.title.trim(), url: item.url.trim(), id: item.id || pressId(item), addedAt: item.addedAt ?? new Date().toISOString() }
    setNotice(savePressDraft(out) ? "Guardada. Ya aparece en Medios en este navegador." : "Este navegador no permite guardar (modo privado).")
    setSaved(getPressDrafts()); setItem(EMPTY)
  }
  const exportJson = () => saveFile("medios.json", JSON.stringify(saved.map(({ draft: _d, ...x }) => x), null, 2))

  return (
    <section id="medios" className="grid scroll-mt-28 gap-5 border-t border-line pt-10">
      <div className="grid gap-1.5">
        <h2 className="m-0 text-2xl font-semibold tracking-tight">Agregar una nota de prensa o entrevista</h2>
        <p className="m-0 max-w-[70ch] text-ink-soft">Llene los datos de la nota. La tarjeta de la derecha muestra cómo se verá en Medios.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <form onSubmit={save} className="grid content-start gap-4 border border-line bg-surface p-5">
          <div className="flex gap-2" role="radiogroup" aria-label="Tipo">
            {(["articulo", "entrevista"] as const).map(k => (
              <button key={k} type="button" role="radio" aria-checked={item.kind === k} onClick={() => set("kind", k)}
                className={cn("cursor-pointer rounded-xs border px-3.5 py-1.5 text-sm font-medium", item.kind === k ? "border-ink bg-ink text-ground" : "border-line-strong bg-transparent text-ink")}>
                {k === "articulo" ? "Artículo" : "Entrevista / video"}</button>))}
          </div>
          <label className="grid gap-1.5 text-sm font-medium">Titular *
            <textarea rows={2} required value={item.title} onChange={e => set("title", e.target.value)} className={field} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">Medio
              <input value={item.outlet ?? ""} onChange={e => set("outlet", e.target.value || undefined)} placeholder="Ej. El Financiero" className={field} /></label>
            <label className="grid gap-1.5 text-sm font-medium">Fecha
              <input type="date" value={item.published ?? ""} onChange={e => set("published", e.target.value || undefined)} className={field} /></label>
          </div>
          <label className="grid gap-1.5 text-sm font-medium">Enlace a la nota original *
            <input type="url" required value={item.url} onChange={e => set("url", e.target.value)} placeholder="https://…" className={field} />
            <span className="text-xs font-normal text-ink-soft">La tarjeta abre este enlace.</span></label>
          <label className="grid gap-1.5 text-sm font-medium">Resumen
            <textarea rows={3} value={item.description ?? ""} onChange={e => set("description", e.target.value || undefined)} placeholder="Una o dos frases (opcional)." className={field} /></label>
          <div className="grid gap-1.5 text-sm font-medium">Imagen
            <div className="flex flex-wrap items-center gap-2">
              <input ref={fileInput} type="file" accept="image/*" className="sr-only"
                onChange={async e => { const f = e.target.files?.[0]; if (f) set("image", await fileToDataUrl(f)); e.target.value = "" }} />
              <button type="button" onClick={() => fileInput.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-line-strong bg-transparent px-3 py-2 text-sm font-medium text-ink"><ImageUp size={15} />{item.image ? "Cambiar imagen" : "Subir imagen"}</button>
              {item.image && <button type="button" onClick={() => set("image", undefined)} className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-sm text-ink-soft"><X size={14} />Quitar</button>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <button type="submit" className="inline-flex cursor-pointer items-center gap-2 rounded-xs border-0 bg-navy px-4 py-2.5 text-sm font-semibold text-white"><Save size={15} />{item.id ? "Guardar cambios" : "Guardar en Medios"}</button>
            {(item.id || item.title || item.url) && <button type="button" onClick={() => setItem(EMPTY)} className="cursor-pointer rounded-xs border border-line-strong bg-transparent px-4 py-2.5 text-sm font-medium text-ink">Limpiar</button>}
            {notice && <span className="inline-flex items-center gap-1.5 text-sm text-[#1B6B3A]"><Check size={15} />{notice}</span>}
          </div>
        </form>
        <div className="grid content-start gap-2 lg:sticky lg:top-28">
          <span className="font-mono text-xs uppercase tracking-wider text-ink-soft">Vista previa</span>
          <PressCard p={{ ...item, title: item.title || "Titular de la nota" }} as="div" />
        </div>
      </div>

      {saved.length > 0 && (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-lg font-semibold">Guardadas en este navegador ({saved.length})</h3>
            <button type="button" onClick={exportJson} className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-line-strong bg-transparent px-3.5 py-2 text-sm font-medium text-ink"><Download size={15} />Descargar JSON para publicar</button>
          </div>
          <ul className="m-0 grid list-none border-t border-line p-0">
            {saved.map(s => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
                <span className="grid min-w-0 flex-1 basis-60">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate font-medium text-navy">{s.title}</a>
                  <span className="text-xs text-ink-soft">{[s.outlet, s.published, s.kind === "entrevista" ? "Entrevista" : "Artículo"].filter(Boolean).join(" · ")}</span>
                </span>
                <button type="button" onClick={() => { setItem({ ...s, draft: undefined }); document.getElementById("medios")?.scrollIntoView({ behavior: "smooth" }) }}
                  className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm text-ink"><Pencil size={14} />Editar</button>
                <button type="button" onClick={() => { removePressDraft(s.id); setSaved(getPressDrafts()) }}
                  className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm text-[#B3261E]"><Trash2 size={14} />Eliminar</button>
              </li>))}
          </ul>
          <p className="m-0 text-[13px] text-ink-soft">Se ven en <Link to="/medios/articulos" className="text-navy">Medios</Link> solo en este navegador. Para publicarlas, envíe el JSON al equipo web.</p>
        </div>
      )}
    </section>
  )
}
