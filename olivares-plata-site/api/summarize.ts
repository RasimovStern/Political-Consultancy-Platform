// Vercel function: POST /api/summarize  (AI summary of pasted article text)
import { handleSummarize } from "../server/summarize-text"

export const POST = (req: Request) => handleSummarize(req)
export const maxDuration = 30
