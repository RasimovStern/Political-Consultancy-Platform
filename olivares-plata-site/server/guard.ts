/**
 * Cost guard for the AI endpoints. The real protection is putting /admin and /api/* behind the
 * host's access control (Netlify password, Vercel protection or Cloudflare Access), see ADMIN-IMPORT.md.
 * On top of that: requests from other websites are refused, and each server instance allows
 * at most AI_MAX_PER_HOUR (default 60) AI summaries per visitor IP.
 */
const env = (k: string) => (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env?.[k]
const hits = new Map<string, number[]>()

export function sameSite(req: Request): boolean {
  const origin = req.headers.get("origin") ?? req.headers.get("referer")
  if (!origin) return true                                   // same-origin GETs may omit it
  try { return new URL(origin).host === new URL(req.url).host || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(new URL(origin).host) } catch { return false }
}

export function allowAi(req: Request): boolean {
  if (!sameSite(req)) return false
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "local").split(",")[0].trim()
  const now = Date.now(); const max = Number(env("AI_MAX_PER_HOUR") ?? 60)
  const list = (hits.get(ip) ?? []).filter(t => now - t < 3600_000)
  if (list.length >= max) { hits.set(ip, list); return false }
  list.push(now); hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return true
}
