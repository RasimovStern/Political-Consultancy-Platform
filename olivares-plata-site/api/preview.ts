// Vercel function: GET /api/preview?url=https://…  (&summary=0 for tags only)
import { fetchPreview, HEADERS } from "../server/fetch-preview"
import { allowAi } from "../server/guard"

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const summary = q.get("summary") !== "0"
  const { status, body } = await fetchPreview(q.get("url") ?? "", { summary, ai: summary && allowAi(req) })
  return new Response(JSON.stringify(body), { status, headers: HEADERS })
}

// Reading the article and asking Claude can take ~10 s.
export const maxDuration = 30
