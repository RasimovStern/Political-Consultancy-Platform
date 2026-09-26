import type { Poll } from "./types"

// Transcribed from La Crónica de Hoy, martes 7 de julio de 2026, p. 13 ("Encuesta Crónica · Rumbo a 2027").
// Ficha técnica not printed on that page: fields left undefined render as "Por confirmar".
export const SONORA_2026_07: Poll = {
  slug: "sonora-julio-2026",
  state: "Sonora",
  title: "Encuesta Sonora | Julio 2026",
  topic: "Electoral",
  published: "2026-07-07",
  headline: "Morena encabeza la preferencia por partido con 32%, pero 37% de los sonorenses aún no decide.",
  source: { outlet: "La Crónica de Hoy", detail: "Encuesta Crónica · Rumbo a 2027 · martes 7 de julio de 2026, p. 13" },
  ficha: [
    { label: "Publicación", value: "La Crónica de Hoy, 7 de julio de 2026" },
    { label: "Fecha de levantamiento" },
    { label: "Población objetivo" },
    { label: "Tamaño de muestra" },
    { label: "Margen de error" },
    { label: "Nivel de confianza" },
    { label: "Método" },
    { label: "Patrocinador" },
    { label: "Registro ante autoridad electoral" },
  ],
  preview: [
    { label: "Morena", value: 32, party: "morena" },
    { label: "MC", value: 10, party: "mc" },
    { label: "PAN", value: 8, party: "pan" },
  ],
  sections: [
    {
      title: "Preferencia electoral",
      blocks: [
        { kind: "party-bars", id: "partido", question: "Si hoy hubiera elecciones para gobernador, ¿por cuál partido votaría usted?",
          rows: [
            { label: "PAN", value: 8, party: "pan" }, { label: "PRI", value: 6, party: "pri" },
            { label: "PVEM", value: 2, party: "pvem" }, { label: "PT", value: 2, party: "pt" },
            { label: "MC", value: 10, party: "mc" }, { label: "Morena", value: 32, party: "morena" },
            { label: "Otro", value: 3, party: "otro" }, { label: "No sabe", value: 37, party: "nosabe" },
          ] },
        { kind: "careos", id: "careos", question: "Si se le presentaran estas opciones, ¿por cuál votaría usted para gobernador de Sonora?",
          panels: [
            { title: "Careo 1", rows: [
              { label: "Antonio Astiazarán", value: 15, party: "pan" }, { label: "Ernesto Gándara", value: 7, party: "pri" },
              { label: "Luis D. Colosio Riojas", value: 31, party: "mc" }, { label: "Lorenia Valles", value: 31, party: "morena" },
              { label: "No sabe", value: 7, party: "nosabe" }, { label: "Ninguno", value: 9, party: "ninguno" } ] },
            { title: "Careo 2", rows: [
              { label: "Antonio Astiazarán", value: 19, party: "pan" }, { label: "Ernesto Gándara", value: 7, party: "pri" },
              { label: "Luis D. Colosio Riojas", value: 30, party: "mc" }, { label: "Javier Lamarque", value: 27, party: "morena" },
              { label: "No sabe", value: 8, party: "nosabe" }, { label: "Ninguno", value: 9, party: "ninguno" } ] },
            { title: "Careo 3", rows: [
              { label: "Antonio Astiazarán", value: 19, party: "pan" }, { label: "Ernesto Gándara", value: 7, party: "pri" },
              { label: "Luis D. Colosio Riojas", value: 30, party: "mc" }, { label: "Celida López", value: 25, party: "morena" },
              { label: "No sabe", value: 9, party: "nosabe" }, { label: "Ninguno", value: 10, party: "ninguno" } ] },
          ] },
        { kind: "party-hbars", id: "rechazo", question: "¿Por cuál partido nunca votaría?",
          rows: [
            { label: "PAN", value: 8, party: "pan" }, { label: "PRI", value: 36, party: "pri" },
            { label: "PVEM", value: 1, party: "pvem" }, { label: "PT", value: 3, party: "pt" },
            { label: "MC", value: 2, party: "mc" }, { label: "Morena", value: 22, party: "morena" },
            { label: "Otro", value: 5, party: "otro" }, { label: "No sabe", value: 23, party: "nosabe" },
          ] },
      ],
    },
    {
      title: "Candidaturas",
      blocks: [
        { kind: "rank", id: "morena-candidatura", question: "De las siguientes personas, ¿a quién escogería para la candidatura de Morena a gobernador?",
          panels: [
            { title: "Todos", base: "100% de la muestra", rows: [
              { label: "Lorenia Valles", value: 29 }, { label: "Javier Lamarque", value: 22 }, { label: "Celida López", value: 12 },
              { label: "Ninguno", value: 24 }, { label: "No sabe", value: 14 } ] },
            { title: "Solo morenistas", base: "26% de la muestra", rows: [
              { label: "Lorenia Valles", value: 39 }, { label: "Javier Lamarque", value: 31 }, { label: "Celida López", value: 11 },
              { label: "Ninguno", value: 4 }, { label: "No sabe", value: 15 } ] },
          ] },
        { kind: "balance", id: "opinion", question: "¿Su opinión de… es positiva o negativa?",
          rows: [
            { name: "Luis Donaldo Colosio Riojas", pos: 54, neg: 22, nsnc: 25 },
            { name: "Lorenia Valles", pos: 34, neg: 18, nsnc: 48 },
            { name: "Antonio Astiazarán", pos: 42, neg: 29, nsnc: 30 },
            { name: "Ernesto Gándara", pos: 38, neg: 33, nsnc: 29 },
            { name: "Javier Lamarque", pos: 31, neg: 26, nsnc: 43 },
            { name: "Demian Zepeda", pos: 23, neg: 30, nsnc: 47 },
            { name: "Celida López", pos: 26, neg: 40, nsnc: 35 },
            { name: "Lilly Téllez", pos: 30, neg: 46, nsnc: 24 },
          ] },
      ],
    },
    {
      title: "Gobierno y contexto",
      blocks: [
        { kind: "split", id: "aprobacion", question: "¿Usted aprueba o desaprueba la forma de gobernar de Alfonso Durazo?",
          flag: "El original impreso muestra Aprueba 50%, Desaprueba 50% y No sabe 19% (suma 119%). Se publicará cuando se confirme la cifra correcta.",
          rows: [ { label: "Aprueba", value: 50, tone: "a" }, { label: "Desaprueba", value: 50, tone: "b" }, { label: "No sabe", value: 19, tone: "neutral" } ] },
        { kind: "split", id: "coordinacion", question: "En su opinión, ¿qué tan coordinados trabajan la presidenta Claudia Sheinbaum y el gobernador Alfonso Durazo?",
          rows: [ { label: "Muy / algo coordinados", value: 53, tone: "a" }, { label: "Poco / nada coordinados", value: 34, tone: "b" }, { label: "No sabe", value: 13, tone: "neutral" } ] },
        { kind: "split", id: "continuidad", question: "¿Usted qué prefiere: que siga gobernando Morena o que gobierne otro partido?",
          rows: [ { label: "Que siga Morena", value: 40, tone: "a" }, { label: "Que gobierne otro partido", value: 45, tone: "b" }, { label: "No sabe", value: 15, tone: "neutral" } ] },
        { kind: "split", id: "programas", question: "¿Usted o algún familiar recibe algún programa social del gobierno federal?",
          rows: [ { label: "Sí", value: 62, tone: "a" }, { label: "No", value: 38, tone: "b" } ] },
      ],
    },
  ],
}
