import { Flame, Hourglass, Snowflake, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStreak } from '../hooks/useStreak'
import {
  loadStreakNotificationsEnabled,
  subscribeStreakNotifications,
} from '../lib/streakPrefs'
import { loadStreakData } from '../services/streakStorage'

function getTimeLeftUntilMidnight(
  now: Date,
  simulatedEvening: boolean,
): { totalMinutes: number; label: string } {
  if (import.meta.env.DEV && simulatedEvening) {
    return { totalMinutes: 180, label: '3h 0m left' }
  }

  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  )
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime())
  const totalMinutes = Math.ceil(diffMs / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return {
    totalMinutes,
    label: hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`,
  }
}

export function StreakAlerts() {
  const {
    displayStreak,
    goalComplete,
    shouldCelebrate,
    shouldShowFreezeNotice,
    simulatedEvening,
    dismissCelebration,
    dismissFreezeNotice,
  } = useStreak()

  const [notificationsEnabled, setNotificationsEnabled] = useState(() =>
    loadStreakNotificationsEnabled(),
  )
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const unsubscribe = subscribeStreakNotifications((enabled) => {
      setNotificationsEnabled(enabled)
    })

    const minuteTimer = window.setInterval(() => {
      const current = new Date()
      setNow(current)
      // Trigger midnight rollover check if date changed
      void loadStreakData()
    }, 60_000)

    return () => {
      unsubscribe()
      window.clearInterval(minuteTimer)
    }
  }, [])

  const { totalMinutes, label: timeLeftLabel } = getTimeLeftUntilMidnight(
    now,
    simulatedEvening,
  )
  const showWarning =
    notificationsEnabled && !goalComplete && totalMinutes > 0 && totalMinutes < 360

  return (
    <div className="space-y-3">
      {/* One-time Celebration */}
      {shouldCelebrate && (
        <div
          role="status"
          data-testid="streak-celebration"
          className="lexora-celebrate-enter flex items-center justify-between gap-3 rounded-xl border border-[#F97316]/50 bg-[#182235] px-4 py-3 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F97316]/15">
              <Flame
                aria-hidden="true"
                className="h-5 w-5"
                color="#F97316"
                fill="#F97316"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-white">
                Day {displayStreak} streak!
              </p>
              <p className="text-xs text-slate-300">
                Daily reading goal completed.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissCelebration}
            aria-label="Dismiss streak celebration"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-[#263449] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* One-time Streak Freeze Notice */}
      {shouldShowFreezeNotice && (
        <div
          role="status"
          data-testid="streak-freeze-notice"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/40 bg-[#182235] px-4 py-3 text-sm text-slate-200"
        >
          <div className="flex items-center gap-2.5">
            <Snowflake className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <span>A streak freeze protected yesterday.</span>
          </div>

          <button
            type="button"
            onClick={dismissFreezeNotice}
            aria-label="Dismiss freeze notice"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-[#263449] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Hourglass Midnight Warning (< 6h remaining) */}
      {showWarning && (
        <div
          role="status"
          data-testid="streak-warning-bar"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 sm:text-sm"
        >
          <div className="flex items-center gap-2">
            <Hourglass className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Complete your daily reading goal before midnight.</span>
          </div>
          <span className="font-mono text-xs font-semibold text-amber-300">
            {timeLeftLabel}
          </span>
        </div>
      )}
    </div>
  )
}
