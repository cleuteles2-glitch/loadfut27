import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { FloatingDock } from './components/FloatingDock'
import { PartidasPage } from './pages/PartidasPage'
import { MatchDetailPage } from './pages/MatchDetailPage'
import { DashboardPage } from './pages/DashboardPage'
import { RadarPage } from './pages/RadarPage'
import { LivePage } from './pages/LivePage'
import { GestaoBancaPage } from './pages/GestaoBancaPage'
import { VStatsAIPage } from './pages/VStatsAIPage'
import { AuthPage } from './pages/AuthPage'
import { PrivacidadePage } from './pages/PrivacidadePage'
import { NotFoundPage } from './pages/NotFoundPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function AppShell() {
  const { pathname } = useLocation()
  const showDock = pathname !== '/auth'

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Navigate to="/partidas" replace />} />
        <Route path="/partidas" element={<PartidasPage />} />
        <Route path="/match/:id" element={<MatchDetailPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/radar" element={<RadarPage />} />
        <Route path="/live" element={<LivePage />} />
        <Route path="/gestao-banca" element={<GestaoBancaPage />} />
        <Route path="/loadfut-ai" element={<VStatsAIPage />} />
        <Route path="/vstats-ai" element={<Navigate to="/loadfut-ai" replace />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/privacidade.html" element={<PrivacidadePage />} />
        <Route path="/privacidade" element={<PrivacidadePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {showDock && <FloatingDock />}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
