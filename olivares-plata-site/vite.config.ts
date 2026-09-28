import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  // Two pages: the public site, and Administración (its own page so the host can password-protect /admin/).
  build: { rollupOptions: { input: { main: path.resolve(__dirname, "index.html"), admin: path.resolve(__dirname, "admin/index.html") } } },
})
