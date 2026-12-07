import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LibraryPage } from './pages/LibraryPage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { ReaderPage } from './pages/ReaderPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/read/:id" element={<ReaderPage />} />
          <Route
            path="/vault"
            element={
              <PlaceholderPage
                title="Vocabulary Vault"
                subtitle="Saved words and notes will appear here."
              />
            }
          />
          <Route
            path="/stats"
            element={
              <PlaceholderPage
                title="Reading Stats"
                subtitle="Detailed reading analytics will appear here."
              />
            }
          />
          <Route
            path="/settings"
            element={
              <PlaceholderPage
                title="Settings"
                subtitle="Reader and storage preferences will appear here."
              />
            }
          />
          <Route
            path="*"
            element={
              <PlaceholderPage
                title="Page Not Found"
                subtitle="Choose a section from the navigation menu."
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
