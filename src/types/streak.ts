export interface StreakData {
  currentStreak: number
  longestStreak: number
  lastCompletedDate: string | null
  streakFreezes: number
  dailyReadingMinutes: number
  dailyReadingSeconds: number
  dailyWordsLearned: string[]
  completedDays: string[]
  frozenDays: string[]
  activeDate: string | null
}
