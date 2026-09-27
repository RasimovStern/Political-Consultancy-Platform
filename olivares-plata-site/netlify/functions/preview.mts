// Netlify function: GET /api/preview?url=https://…  (&summary=0 for tags only)
import { fetchPreview, HEADERS } from "../../server/fetch-preview"
import { sameSite } from "../../server/guard"

export default async (req: Request) => {
  const q = new URL(req.url).searchParams
  const summary = q.get("summary") !== "0"
  if (!sameSite(req)) return new Response(JSON.stringify({ error: "Solo para este sitio." }), { status: 403, headers: HEADERS })
  const { status, body } = await fetchPreview(q.get("url") ?? "", { summary })
  return new Response(JSON.stringify(body), { status, headers: HEADERS })
}
export const config = { path: "/api/preview" }
