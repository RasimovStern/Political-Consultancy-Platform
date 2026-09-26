import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

/** `npm run dev`: serve /api/preview and /api/summarize locally with the same code as the hosted functions. */
const previewApi = (): Plugin => ({
  name: "preview-api",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url?.startsWith("/api/preview")) {
        const mod = await server.ssrLoadModule("/server/fetch-preview.ts")
        const q = new URL(req.url, "http://x").searchParams
        const { status, body } = await mod.fetchPreview(q.get("url") ?? "", { summary: q.get("summary") !== "0" })
        res.writeHead(status, mod.HEADERS); res.end(JSON.stringify(body)); return
      }
      if (req.url?.startsWith("/api/summarize")) {
        const mod = await server.ssrLoadModule("/server/summarize-text.ts")
        const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
        const r: Response = await mod.handleSummarize(new Request(`http://${req.headers.host}${req.url}`, {
          method: req.method, headers: req.headers as Record<string, string>, body: req.method === "POST" ? Buffer.concat(chunks) : undefined }))
        res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); return
      }
      next()
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), previewApi()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
})
