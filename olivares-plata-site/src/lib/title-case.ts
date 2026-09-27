/**
 * Fixes the capitalisation of news headlines (Spanish/Portuguese style: sentence case,
 * proper nouns and acronyms capitalised):
 *  - headlines guessed from the link: "brasileira-atlasintel-lidera-ranking" → "Brasileira AtlasIntel lidera ranking",
 *    also restoring common accents ("segun" → "según", "eleicao" → "eleição", "-cion" → "-ción");
 *  - headlines published IN CAPITALS: "MORENA AVENTAJA EN SONORA" → "Morena aventaja en Sonora".
 * Proper nouns come from a built-in list (parties, Mexican states, countries, polling names,
 * outlets) plus any context text (the article's teaser or body): a word written with capitals there
 * is written the same way in the headline.
 * Relative imports only: this file also runs in the server functions.
 */
import { PARTY_SEED } from "../content/parties"

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** Words and multi-word names always written this way. Keys are matched without accents. */
const PROPER = [
  // polling and media
  "AtlasIntel", "FiveThirtyEight", "Nate Silver", "Olivares Plata", "Olivares Plata Consultores", "Silver Bulletin", "Ipsos", "Gallup", "Datafolha", "Quaest", "Mitofsky", "Enkoll", "Massive Caller", "El Financiero", "El Universal", "Milenio",
  "Excélsior", "La Jornada", "Animal Político", "El Sol de Toluca", "El Heraldo de México", "El Economista", "Infobae", "O Globo", "Estadão", "Washington Post", "New York Times", "The New York Times", "Reuters", "Bloomberg", "CNN", "YouTube",
  // institutions and acronyms
  "INE", "INEGI", "IEEM", "IEE", "TEPJF", "TRIFE", "SCJN", "IMSS", "ISSSTE", "SEP", "SAT", "Pemex", "CFE", "UNAM", "IPN", "OCDE", "OECD", "ONU", "OEA", "FMI", "PIB", "EE. UU.", "EE.UU.", "EUA", "USA", "UE", "T-MEC", "CDMX", "Edomex", "TSE", "STF",
  // Mexico: states and cities
  "México", "Estado de México", "Ciudad de México", "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua", "Coahuila", "Colima", "Durango", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco",
  "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
  "Toluca", "Monterrey", "Guadalajara", "Tijuana", "Hermosillo", "Mérida", "Metepec", "Naucalpan", "Ecatepec", "Neza", "Nezahualcóyotl",
  // countries and regions
  "Brasil", "Argentina", "Chile", "Colombia", "Perú", "Venezuela", "Ecuador", "Uruguay", "Paraguay", "Bolivia", "Guatemala", "Honduras", "Cuba", "Canadá", "España", "Portugal", "Francia", "Alemania", "Italia", "Reino Unido", "China", "Rusia", "Ucrania", "Israel",
  "Estados Unidos", "América Latina", "Latinoamérica", "Europa", "São Paulo", "Rio de Janeiro", "Brasília", "Nueva York", "Washington", "Texas", "California", "New Hampshire", "Pinheiros",
  // people frequently in Mexican political news
  "Sheinbaum", "Claudia Sheinbaum", "López Obrador", "AMLO", "Xóchitl Gálvez", "Máynez", "Delfina Gómez", "Alejandro Moreno", "Trump", "Donald Trump", "Biden", "Harris", "Lula", "Bolsonaro", "Milei",
  // days/months are lowercase in Spanish, nothing to add
]
const LOWER_KEEP = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "o", "u", "en", "a", "al", "con", "por", "para", "sin", "sobre", "da", "do", "das", "dos", "na", "no", "nas", "nos", "em", "com", "um", "uma", "the", "of", "and", "in"])

/** Accents lost in URL slugs. Only unambiguous words; plus the -ción/-sión/-ção/-ções endings below. */
const ACCENTED = ("según aprobación elección votación participación intención público pública país países líder líderes política políticas político políticos económica económico economía " +
  "también después análisis región nación información población cámara medición metodología previsión estadística estadístico última último últimos número números " +
  "mayoría oposición gobernación administración legislación comisión dirección quién cuál cuánto qué cómo dónde " +
  "precisão eleição eleições estatístico estatística histórico histórica área média médio além após até então já não são previsão votação avaliação aprovação reprovação " +
  "prévia presidência câmara vitória índice índices méxico brasileña brasileño américa día días mañana crítica críticas éxito jóvenes régimen fórmula única único más").split(/\s+/).filter(Boolean)
const ACCENTS: Record<string, string> = Object.fromEntries(ACCENTED.map(w => [strip(w), w]))
// "mas" (Portuguese "but"), "ano" (Portuguese "year") and "si" (Spanish "if") are ambiguous: only fixed in Spanish.
const ES_ONLY = new Set(["mas", "ano", "anos", "si"])
Object.assign(ACCENTS, { ano: "año", anos: "años" })

function properMap(context: string[]): Map<string, string> {
  const m = new Map<string, string>()
  const add = (cased: string) => { const k = strip(cased); if (k && !m.has(k)) m.set(k, cased) }
  PROPER.forEach(add)
  // Party acronyms and multi-word names; short names that are also everyday words (Podemos, Sumar,
  // Portuguese "na") are left out.
  const AMBIGUOUS = new Set(["NA", "RE", "FA", "PL", "PS", "CD", "Cs", "Indep.", "Dem.", "Rep.", "Liberal", "Conservative", "Reform", "Labour", "Pacto", "Podemos", "Sumar", "Piraten", "Otros", "Ninguno", "No sabe", "Nulos"])
  PARTY_SEED.forEach(p => {
    if (p.generic) return
    if (!AMBIGUOUS.has(p.short)) add(p.short)
    if (p.name.split(" ").length >= 2 && p.name.split(" ").length <= 5 && !/[()]/.test(p.name)) add(p.name)
  })
  // Capitalised words (not sentence-initial) and ACRONYMS found in context text.
  for (const t of context) for (const m2 of t.matchAll(/(?<![.!?:]\s|^)(?<=\s|\(|«|“|")([A-ZÁÉÍÓÚÑÂÊÔÃÕÇ][\p{L}’'-]*[\p{L}]|[A-Z]{2,6})\b/gu)) {
    const w = m2[1]; const k = strip(w)
    if (!LOWER_KEEP.has(k) && !m.has(k) && w.length > 1) m.set(k, w)
  }
  return m
}

const isShouting = (s: string) => { const letters = s.replace(/[^\p{L}]/gu, ""); return letters.length >= 8 && letters.replace(/[^\p{Lu}]/gu, "").length / letters.length > 0.7 }

/**
 * @param title    headline as found (slug-derived, ALL CAPS or already fine)
 * @param opts.guessed  true when the headline came from the link (accents and capitals are missing)
 * @param opts.lang     "es", "pt", … (accent rules)
 * @param opts.context  teaser/body text used to learn how names are written
 */
export function fixTitle(title: string, opts: { guessed?: boolean; lang?: string; context?: string[] } = {}): string {
  const t = title.replace(/\s+/g, " ").trim()
  if (!t) return t
  const shouting = isShouting(t)
  if (!opts.guessed && !shouting) return t                                    // the outlet's own casing wins
  const lang = (opts.lang ?? "es").slice(0, 2)
  const proper = properMap(opts.context ?? [])
  const maxLen = Math.max(1, ...[...proper.keys()].map(k => k.split(" ").length))
  const words = t.toLowerCase().split(" ")
  const out: string[] = []
  for (let i = 0; i < words.length;) {
    let hit = false
    for (let n = Math.min(maxLen, words.length - i); n >= 1 && !hit; n--) {       // longest multi-word name first
      const phrase = words.slice(i, i + n)
      const bare = phrase.map(w => w.replace(/^[«"“(¿¡]+|[»"”),.:;!?]+$/g, ""))
      const cased = proper.get(strip(bare.join(" ")))
      if (cased) {
        const pre = phrase[0].match(/^[«"“(¿¡]+/)?.[0] ?? "", post = phrase[n - 1].match(/[»"”),.:;!?]+$/)?.[0] ?? ""
        out.push(pre + cased + post); i += n; hit = true
      }
    }
    if (hit) continue
    let w = words[i]
    if (opts.guessed) {
      const core = w.replace(/[^\p{L}]/gu, "")
      const k = strip(core)
      const acc = ACCENTS[k] && (!ES_ONLY.has(k) || lang === "es") ? ACCENTS[k]
        : lang === "pt" ? core.replace(/coes$/, "ções").replace(/cao$/, "ção").replace(/soes$/, "sões").replace(/sao$/, "são")
        : core.replace(/cion$/, "ción").replace(/sion$/, "sión")
      if (acc && acc !== core) w = w.replace(core, acc)
    }
    out.push(w); i++
  }
  // Sentence case: first letter, and the first letter after a colon or question mark opener stays lower (Spanish style).
  const s = out.join(" ")
  return s.replace(/^([«"“(¿¡]*)(\p{Ll})/u, (_, p, c) => p + c.toUpperCase())
}
