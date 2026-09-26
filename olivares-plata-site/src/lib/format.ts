// Mexican number and date formatting (es-MX): 1,200 and 2.8%, not es-ES 1.200 / 2,8.
export const num = (n: number) => n.toLocaleString("es-MX")
export const pct = (n: number) => `${n.toLocaleString("es-MX")}%`
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0")
export const date = (iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) =>
  new Date(iso + "T12:00:00").toLocaleDateString("es-MX", opts)
