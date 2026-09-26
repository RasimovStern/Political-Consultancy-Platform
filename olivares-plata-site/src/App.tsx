import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom"
import { Layout } from "@/components/layout"
import { PollsPage } from "@/pages/polls"
import { PollDetailPage } from "@/pages/poll-detail"
import { ContactoPage, MediosPage, NosotrosPage, PracticasPage } from "@/pages/pages"
import { NotFound } from "@/pages/not-found"
import { HomePage } from "@/pages/home"
import { AdminPage } from "@/pages/admin"

// The preview build (single HTML file) needs hash routing; the real site uses clean URLs.
const Router = import.meta.env.VITE_HASH_ROUTER ? HashRouter : BrowserRouter

export default function App() {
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
          <Route path="admin" element={<AdminPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Router>
  )
}
