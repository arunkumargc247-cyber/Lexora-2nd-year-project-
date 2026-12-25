import {
  Archive,
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Settings,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { StreakAlerts } from './StreakAlerts'
import { StreakBadge } from './StreakBadge'
import { StreakModal } from './StreakModal'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/library', label: 'Library', icon: BookOpen, end: false },
  { to: '/vault', label: 'Vault', icon: Archive, end: false },
  { to: '/stats', label: 'Stats', icon: BarChart3, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
] as const

export function AppLayout() {
  const [streakModalOpen, setStreakModalOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#263449] bg-[#0B0F19] md:flex">
        <div className="flex h-16 items-center justify-between gap-2 border-b border-[#263449] px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
              <BookOpen className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-[0.22em] text-white">
              LEXORA
            </span>
          </div>
          <StreakBadge onClick={() => setStreakModalOpen(true)} />
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border border-[#38BDF8]/30 bg-[#182235] text-[#38BDF8]'
                    : 'border border-transparent text-slate-400 hover:bg-[#182235]/60 hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[#263449] px-5 py-4">
          <p className="text-xs text-slate-500">Offline-first local reader</p>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#263449] bg-[#0B0F19]/95 px-4 backdrop-blur-sm md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="text-base font-bold tracking-[0.2em] text-white">
            LEXORA
          </span>
        </div>
        <StreakBadge onClick={() => setStreakModalOpen(true)} />
      </header>

      {/* Main Content Area */}
      <main className="pb-24 md:pb-10 md:pl-64">
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <StreakAlerts />
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#263449] bg-[#182235]/95 backdrop-blur-sm md:hidden"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#38BDF8]' : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <StreakModal
        open={streakModalOpen}
        onClose={() => setStreakModalOpen(false)}
      />
    </div>
  )
}
