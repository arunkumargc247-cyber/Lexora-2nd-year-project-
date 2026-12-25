import { Bell, Database, Languages } from 'lucide-react'
import { useState } from 'react'
import {
  loadTargetLanguage,
  saveTargetLanguage,
  SUPPORTED_LANGUAGES,
} from '../lib/languages'
import {
  loadStreakNotificationsEnabled,
  saveStreakNotificationsEnabled,
} from '../lib/streakPrefs'

export function SettingsPage() {
  const [streakNotifications, setStreakNotifications] = useState(() =>
    loadStreakNotificationsEnabled(),
  )
  const [targetLanguage, setTargetLanguage] = useState(() =>
    loadTargetLanguage(),
  )

  const handleToggleNotifications = () => {
    const next = !streakNotifications
    setStreakNotifications(next)
    saveStreakNotificationsEnabled(next)
  }

  const handleLanguageChange = (code: string) => {
    setTargetLanguage(code)
    saveTargetLanguage(code)
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your streak reminders, translation preferences, and local
          storage.
        </p>
      </header>

      <div className="space-y-4">
        {/* Streak Notifications Toggle */}
        <section className="flex items-center justify-between gap-4 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F97316]/15 text-[#F97316]">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Streak notifications
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Show an in-app reminder banner when fewer than 6 hours remain
                until midnight and today&apos;s reading goal is incomplete.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={streakNotifications}
            aria-label="Streak notifications"
            data-testid="streak-notifications-toggle"
            onClick={handleToggleNotifications}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              streakNotifications
                ? 'border-[#38BDF8] bg-[#38BDF8]'
                : 'border-[#263449] bg-[#0B0F19]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                streakNotifications ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </section>

        {/* Default Translation Language */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#263449] bg-[#182235] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
              <Languages className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Default translation language
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Applied automatically when looking up words inside the reader.
              </p>
            </div>
          </div>

          <select
            aria-label="Default translation language"
            value={targetLanguage}
            onChange={(event) => handleLanguageChange(event.target.value)}
            className="w-fit rounded-lg border border-[#263449] bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option
                key={lang.code}
                value={lang.code}
                className="bg-[#182235]"
              >
                {lang.label}
              </option>
            ))}
          </select>
        </section>

        {/* Local Storage Info */}
        <section className="flex items-start gap-3.5 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-700/40 text-slate-300">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              Local-first privacy
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Books, reading progress, saved vocabulary, and streak history are
              stored locally in your browser via IndexedDB and localStorage.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
