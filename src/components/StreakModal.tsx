import {
  Award,
  BookOpen,
  Clock,
  Flame,
  RotateCcw,
  Snowflake,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import { useStreak } from '../hooks/useStreak'
import {
  DAILY_GOAL_MINUTES,
  DAILY_GOAL_WORDS,
} from '../services/streakService'
import {
  devAdvanceDays,
  devResetStreakData,
  devToggleSimulatedEvening,
} from '../services/streakStorage'
import { WeeklyCalendar } from './WeeklyCalendar'

interface StreakModalProps {
  open: boolean
  onClose: () => void
}

export function StreakModal({ open, onClose }: StreakModalProps) {
  const { data, today, displayStreak, simulatedEvening } = useStreak()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const minutesPct = Math.min(
    100,
    Math.round((data.dailyReadingMinutes / DAILY_GOAL_MINUTES) * 100),
  )
  const wordsPct = Math.min(
    100,
    Math.round((data.dailyWordsLearned.length / DAILY_GOAL_WORDS) * 100),
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="streak-modal-title"
      onClick={onClose}
    >
      <div
        data-testid="streak-modal"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#263449] bg-[#182235] p-5 text-slate-100 shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#263449] pb-4">
          <div className="flex items-center gap-2.5">
            <Flame
              className="h-5 w-5"
              color="#F97316"
              fill={displayStreak > 0 ? '#F97316' : 'none'}
            />
            <h2
              id="streak-modal-title"
              className="text-lg font-bold text-white"
            >
              Reading Streak
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close streak modal"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-[#263449] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#263449] bg-[#0B0F19] p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Flame className="h-3.5 w-3.5 text-[#F97316]" />
                <span>Current</span>
              </div>
              <p
                data-testid="modal-current-streak"
                className="mt-1.5 text-2xl font-bold text-white"
              >
                {displayStreak}
              </p>
            </div>

            <div className="rounded-xl border border-[#263449] bg-[#0B0F19] p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Award className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Longest</span>
              </div>
              <p
                data-testid="modal-longest-streak"
                className="mt-1.5 text-2xl font-bold text-white"
              >
                {data.longestStreak}
              </p>
            </div>

            <div className="rounded-xl border border-[#263449] bg-[#0B0F19] p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Snowflake className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Freezes</span>
              </div>
              <p
                data-testid="modal-streak-freezes"
                className="mt-1.5 text-2xl font-bold text-white"
              >
                {data.streakFreezes}
              </p>
            </div>
          </div>

          {/* Today's Progress Bars */}
          <div className="space-y-3 rounded-xl border border-[#263449] bg-[#0B0F19]/80 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-300">
                Today&apos;s Goal (Either 5 min or 5 words)
              </span>
              <span className="font-mono text-slate-400">{today}</span>
            </div>

            {/* Minutes Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Reading time today
                </span>
                <span className="font-mono text-slate-200">
                  {data.dailyReadingMinutes} / {DAILY_GOAL_MINUTES} min
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#182235]">
                <div
                  className="h-full rounded-full bg-[#38BDF8] transition-[width] duration-200"
                  style={{ width: `${minutesPct}%` }}
                />
              </div>
            </div>

            {/* Words Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <BookOpen className="h-3.5 w-3.5 text-[#F97316]" />
                  Words learned today
                </span>
                <span className="font-mono text-slate-200">
                  {data.dailyWordsLearned.length} / {DAILY_GOAL_WORDS} words
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#182235]">
                <div
                  className="h-full rounded-full bg-[#F97316] transition-[width] duration-200"
                  style={{ width: `${wordsPct}%` }}
                />
              </div>
            </div>

            {data.dailyWordsLearned.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {data.dailyWordsLearned.map((word) => (
                  <span
                    key={word}
                    className="rounded border border-[#263449] bg-[#182235] px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    {word}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Weekly Calendar */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              This Week
            </h3>
            <WeeklyCalendar
              today={today}
              completedDays={data.completedDays}
              frozenDays={data.frozenDays}
            />
          </div>

          {/* Developer-only Date Simulator (never included in production builds) */}
          {import.meta.env.DEV && (
            <div
              data-testid="dev-date-simulator"
              className="space-y-2.5 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-3.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-300">
                  Dev Date Simulator
                </span>
                <span className="font-mono text-slate-400">
                  {today}
                  {simulatedEvening ? ' (21:00)' : ''}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void devAdvanceDays(1)}
                  className="rounded-md border border-[#263449] bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-[#38BDF8]/60 hover:text-white"
                >
                  Next day
                </button>
                <button
                  type="button"
                  onClick={() => void devAdvanceDays(2)}
                  className="rounded-md border border-[#263449] bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-[#38BDF8]/60 hover:text-white"
                >
                  Miss 1 day
                </button>
                <button
                  type="button"
                  onClick={() => void devAdvanceDays(3)}
                  className="rounded-md border border-[#263449] bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-[#38BDF8]/60 hover:text-white"
                >
                  Skip 2 days
                </button>
                <button
                  type="button"
                  onClick={() => void devToggleSimulatedEvening()}
                  aria-pressed={simulatedEvening}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    simulatedEvening
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                      : 'border-[#263449] bg-[#0B0F19] text-slate-200 hover:border-amber-400/50'
                  }`}
                >
                  Sim &lt;6h left
                </button>
                <button
                  type="button"
                  onClick={() => void devResetStreakData()}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset streak data
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
