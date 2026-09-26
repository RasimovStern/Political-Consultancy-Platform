// Netlify function: POST /api/summarize  (AI summary of pasted article text)
import { handleSummarize } from "../../server/summarize-text"

export default (req: Request) => handleSummarize(req)
export const config = { path: "/api/summarize" }
