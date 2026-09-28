/**
 * Password for Administración (/admin/). The browser asks for a user and password (HTTP Basic auth).
 * Set them in Netlify → Site configuration → Environment variables:
 *   ADMIN_USER      (optional, default «equipo»)
 *   ADMIN_PASSWORD  (required; without it /admin/ stays closed)
 * Nothing secret lives in the code. This is the site's only server-side code; it calls no outside service.
 */
declare const Netlify: { env: { get(name: string): string | undefined } }

const sameText = (a: string, b: string) => {
  // Compare every character so the time taken doesn't reveal how much of the password matched.
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

export default async (request: Request, context: { next: () => Promise<Response> }) => {
  const user = Netlify.env.get("ADMIN_USER") || "equipo"
  const password = Netlify.env.get("ADMIN_PASSWORD")
  if (!password) return new Response("Administración no está configurada: falta ADMIN_PASSWORD en Netlify.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } })
  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ")
  if (scheme === "Basic" && encoded) {
    let decoded = ""
    try { decoded = new TextDecoder().decode(Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0))) } catch { /* malformed header */ }
    const i = decoded.indexOf(":")
    if (i > 0 && sameText(decoded.slice(0, i), user) && sameText(decoded.slice(i + 1), password)) {
      const res = await context.next()
      const out = new Response(res.body, res)   // copy: the host's response headers may be read-only
      out.headers.set("cache-control", "no-store")
      return out
    }
  }
  return new Response("Se necesita usuario y contraseña para Administración.", {
    status: 401,
    headers: { "www-authenticate": 'Basic realm="Administracion Olivares Plata", charset="UTF-8"', "content-type": "text/plain; charset=utf-8" },
  })
}

export const config = { path: ["/admin", "/admin/*"] }
