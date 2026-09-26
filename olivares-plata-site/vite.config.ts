import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

/** `npm run dev`: serve /api/preview locally with the same code as the hosted function. */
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
      next()
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), previewApi()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
})
