/**
 * The link-preview endpoint downloads other sites' pages, so other websites may not use it as a free fetcher.
 * The real protection is putting /admin and /api/* behind the host's access control
 * (Netlify password, Vercel protection or Cloudflare Access), see ADMIN-IMPORT.md.
 */

export function sameSite(req: Request): boolean {
  const origin = req.headers.get("origin") ?? req.headers.get("referer")
  if (!origin) return true                                   // same-origin GETs may omit it
  try { return new URL(origin).host === new URL(req.url).host || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(new URL(origin).host) } catch { return false }
}
