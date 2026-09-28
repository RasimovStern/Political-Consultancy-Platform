import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Administración: separate page (admin/index.html) so the host can protect /admin/ with a password.
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-500.css'
import '@fontsource/schibsted-grotesk/latin-600.css'
import '@fontsource/schibsted-grotesk/latin-700.css'
import '@fontsource/schibsted-grotesk/latin-800.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import './index.css'
import App from './App.tsx'
import { AdminPage } from './pages/admin.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App admin={<AdminPage />} />
  </StrictMode>,
)
