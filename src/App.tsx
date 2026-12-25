import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LibraryPage } from './pages/LibraryPage'
import { ReaderPage } from './pages/ReaderPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { VaultPage } from './pages/VaultPage'

function NotFoundPage() {
  return (
    <section className="rounded-xl border border-[#263449] bg-[#182235] p-8 text-center">
      <h1 className="text-2xl font-bold text-white">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-400">
        The page you requested does not exist.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex items-center rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] hover:bg-sky-300"
      >
        Return to Dashboard
      </Link>
    </section>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/read/:id" element={<ReaderPage />} />
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/vault" element={<VaultPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
