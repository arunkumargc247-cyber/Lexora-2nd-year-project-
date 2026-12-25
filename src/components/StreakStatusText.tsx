import { useStreak } from '../hooks/useStreak'

export function StreakStatusText({ compact = false }: { compact?: boolean }) {
  const { data, displayStreak } = useStreak()

  return (
    <span
      data-testid="streak-navbar-status"
      className={
        compact
          ? 'text-xs text-slate-300'
          : 'text-xs text-slate-300'
      }
    >
      Streak: {displayStreak} | Today: {data.dailyReadingMinutes}m ·{' '}
      {data.dailyWordsLearned.length}/5 words
    </span>
  )
}
