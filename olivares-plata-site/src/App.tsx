import { lazy, Suspense, useEffect, type ReactNode } from "react"
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom"
import { Layout } from "@/components/layout"
import { PollsPage } from "@/pages/polls"
import { PollDetailPage } from "@/pages/poll-detail"
import { ContactoPage, MediosPage, NosotrosPage, PracticasPage } from "@/pages/pages"
import { NotFound } from "@/pages/not-found"
import { HomePage } from "@/pages/home"
import { ADMIN_HREF, HASH_ROUTING } from "@/lib/admin-href"

// The preview build (single HTML file) needs hash routing; the real site uses clean URLs.
const Router = HASH_ROUTING ? HashRouter : BrowserRouter

// The one-file preview keeps Admin in the same page; on the real site this branch is removed at build time.
const PreviewAdmin = HASH_ROUTING ? lazy(() => import("@/pages/admin").then(m => ({ default: m.AdminPage }))) : null

/** On the public site, /admin is a separate page behind the host's password: load it from the server. */
function ToAdminPage() {
  useEffect(() => { if (!location.pathname.startsWith("/admin/")) location.replace(ADMIN_HREF) }, [])
  return <p className="mx-auto max-w-[1180px] px-5 py-32">Abriendo Administración…</p>
}

/** `admin`: the admin page, passed only by the admin entry (src/admin-main.tsx). */
export default function App({ admin }: { admin?: ReactNode }) {
  const adminRoute = admin ?? (PreviewAdmin ? <Suspense fallback={null}><PreviewAdmin /></Suspense> : <ToAdminPage />)
  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          {/* Inicio: provisional, built on the parallax-scrolling component until the client's templates arrive. */}
          <Route index element={<HomePage />} />
          <Route path="encuestas" element={<PollsPage />} />
          <Route path="encuestas/:slug" element={<PollDetailPage />} />
          <Route path="practicas" element={<PracticasPage />} />
          <Route path="nosotros" element={<NosotrosPage />} />
          <Route path="contacto" element={<ContactoPage />} />
          <Route path="medios" element={<Navigate to="/medios/articulos" replace />} />
          <Route path="medios/articulos" element={<MediosPage kind="articulos" />} />
          <Route path="medios/entrevistas" element={<MediosPage kind="entrevistas" />} />
          <Route path="admin" element={adminRoute} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Router>
  )
}
