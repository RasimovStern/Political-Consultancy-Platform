import type { SVGProps } from "react"

/*
 * Practice icons drawn for Olivares Plata (not a library set).
 * One grammar: 48-unit grid, navy 1.75 line, one gold fill per icon. The gold piece is the
 * logo's half-disc (or a slice of it), so every icon carries the mark.
 * Strokes use pathLength=1 and gold fills carry `.f`, so `.icon-draw` can draw the strokes in (see index.css; off under reduced motion).
 */

type P = SVGProps<SVGSVGElement>
const Svg = ({ children, ...p }: P) => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
)
const GOLD = "#F2CF3A"

/** Encuestas estatales: a ballot sheet whose answers are bars; the leading bar is gold. */
export const IconEncuestas = (p: P) => (
  <Svg {...p}>
    <path pathLength={1} d="M12 6h18l7 7v29H12z" />
    <path pathLength={1} d="M30 6v7h7" />
    <path d="M17 19h14v4H17z" className="f" fill={GOLD} stroke="none" />
    <path pathLength={1} d="M17 28h9M17 34h12" />
  </Svg>
)

/** Opinión pública: two voices overlapping; the half-disc sits where they meet. */
export const IconOpinion = (p: P) => (
  <Svg {...p}>
    <path pathLength={1} d="M6 10h22v14H15l-5 5v-5H6z" />
    <path pathLength={1} d="M28 18h14v14h-4v5l-5-5H20v-4" />
    <path d="M24 13a4.5 4.5 0 0 1 0 9z" className="f" fill={GOLD} stroke="none" />
  </Svg>
)

/** Datos y reportes: a report with a small chart; one gold column, one baseline. */
export const IconDatos = (p: P) => (
  <Svg {...p}>
    <path pathLength={1} d="M8 8h32v32H8z" />
    <path pathLength={1} d="M14 34h20" />
    <path pathLength={1} d="M16 34v-8M22 34V20" />
    <path d="M27 34V14h5v20z" className="f" fill={GOLD} stroke="none" />
    <path pathLength={1} d="M14 14h7" />
  </Svg>
)

/** Estrategia electoral: the logo's open ring with a route that lands on the gold centre. */
export const IconEstrategia = (p: P) => (
  <Svg {...p}>
    <path pathLength={1} d="M26 6.1A18 18 0 1 0 41.9 22" />
    <path pathLength={1} d="M42 6 30 18" />
    <path pathLength={1} d="M35 6h7v7" />
    <path d="M24 17a7 7 0 0 1 0 14z" className="f" fill={GOLD} stroke="none" />
    <path pathLength={1} d="M24 17a7 7 0 0 0 0 14" />
  </Svg>
)

/** Análisis de contexto: a lens reading the terrain; the mark shows through the glass. */
export const IconAnalisis = (p: P) => (
  <Svg {...p}>
    <circle pathLength={1} cx="20" cy="20" r="12" />
    <path pathLength={1} d="m29 29 11 11" />
    <path d="M21 13a7 7 0 0 1 0 14z" className="f" fill={GOLD} stroke="none" />
    <path pathLength={1} d="M13 23l3-3 3 2" />
  </Svg>
)

/** Mensaje: a megaphone; the gold half-disc is the sound leaving it. */
export const IconMensaje = (p: P) => (
  <Svg {...p}>
    <path pathLength={1} d="M8 20h7l17-9v26l-17-9H8z" />
    <path pathLength={1} d="M12 28l3 10h5l-2-9" />
    <path d="M36 17a7 7 0 0 1 0 14z" className="f" fill={GOLD} stroke="none" />
  </Svg>
)

/** Preparación para medios: a microphone on its stand, the capsule half gold. */
export const IconMedios = (p: P) => (
  <Svg {...p}>
    <rect pathLength={1} x="18" y="5" width="12" height="22" rx="6" />
    <path d="M24 5a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6z" className="f" fill={GOLD} stroke="none" />
    <path pathLength={1} d="M12 22a12 12 0 0 0 24 0" />
    <path pathLength={1} d="M24 34v8M17 42h14" />
  </Svg>
)

/** Monitoreo: a screen with the day's pulse; the gold dot is today's reading. */
export const IconMonitoreo = (p: P) => (
  <Svg {...p}>
    <path pathLength={1} d="M5 9h38v24H5z" />
    <path pathLength={1} d="M18 41h12M24 33v8" />
    <path pathLength={1} d="M10 25l6-6 5 4 6-8 5 5" />
    <path d="M36 14.5a4.5 4.5 0 0 1 0 9z" className="f" fill={GOLD} stroke="none" />
    <path pathLength={1} d="M36 14.5a4.5 4.5 0 0 0 0 9" />
  </Svg>
)
