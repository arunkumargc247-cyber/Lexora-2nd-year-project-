import { Flame } from 'lucide-react'
import { useStreak } from '../hooks/useStreak'
import {
  DAILY_GOAL_MINUTES,
  DAILY_GOAL_WORDS,
} from '../services/streakService'

interface StreakBadgeProps {
  onClick: () => void
}

export function StreakBadge({ onClick }: StreakBadgeProps) {
  const { data, displayStreak, goalComplete } = useStreak()

  const minuteRatio = data.dailyReadingMinutes / DAILY_GOAL_MINUTES
  const wordRatio = data.dailyWordsLearned.length / DAILY_GOAL_WORDS
  const goalProgress = Math.min(1, Math.max(0, minuteRatio, wordRatio))

  const radius = 11
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - goalProgress)
  const percent = Math.round(goalProgress * 100)

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="streak-badge"
      aria-label={`Streak: ${displayStreak} ${displayStreak === 1 ? 'day' : 'days'}. Today's goal ${percent}% complete. Open streak details.`}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#263449] bg-[#182235] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:border-[#F97316]/60"
    >
      <span className="relative flex h-7 w-7 items-center justify-center">
        <svg
          aria-hidden="true"
          className="h-7 w-7 -rotate-90"
          viewBox="0 0 28 28"
        >
          <circle
            cx="14"
            cy="14"
            r={radius}
            fill="none"
            stroke="#263449"
            strokeWidth="2.5"
          />
          <circle
            cx="14"
            cy="14"
            r={radius}
            fill="none"
            stroke="#F97316"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <Flame
          aria-hidden="true"
          className="absolute h-3.5 w-3.5 transition-colors"
          color={goalComplete ? '#F97316' : '#64748B'}
          fill={goalComplete ? '#F97316' : 'none'}
        />
      </span>
      <span data-testid="streak-badge-count" className="font-mono text-sm">
        {displayStreak}
      </span>
    </button>
  )
}
