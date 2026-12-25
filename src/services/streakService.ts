import type { StreakData } from '../types/streak'

export const DAILY_GOAL_MINUTES = 5
export const DAILY_GOAL_WORDS = 5
export const INITIAL_STREAK_FREEZES = 1

const MS_PER_DAY = 86_400_000

export function createInitialStreakData(activeDate: string | null = null): StreakData {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: null,
    streakFreezes: INITIAL_STREAK_FREEZES,
    dailyReadingMinutes: 0,
    dailyReadingSeconds: 0,
    dailyWordsLearned: [],
    completedDays: [],
    frozenDays: [],
    activeDate,
  }
}

/**
 * Formats a Date into the user's LOCAL YYYY-MM-DD calendar date (never UTC).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDateParts(dateStr: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: "${dateStr}"`)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return [year, month, day]
}

/**
 * Adds a signed integer number of calendar days using UTC calendar math,
 * avoiding DST shifts and handling month, year, and leap-year boundaries.
 */
export function addDays(dateStr: string, days: number): string {
  const [year, month, day] = parseDateParts(dateStr)
  const utcDate = new Date(Date.UTC(year, month - 1, day + days))
  const nextYear = utcDate.getUTCFullYear()
  const nextMonth = String(utcDate.getUTCMonth() + 1).padStart(2, '0')
  const nextDay = String(utcDate.getUTCDate()).padStart(2, '0')
  return `${nextYear}-${nextMonth}-${nextDay}`
}

export function subtractDays(dateStr: string, days: number): string {
  return addDays(dateStr, -days)
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = parseDateParts(fromDateStr)
  const [ty, tm, td] = parseDateParts(toDateStr)
  const fromUtc = Date.UTC(fy, fm - 1, fd)
  const toUtc = Date.UTC(ty, tm - 1, td)
  return Math.round((toUtc - fromUtc) / MS_PER_DAY)
}

export function isDailyGoalMet(data: StreakData): boolean {
  return (
    data.dailyReadingMinutes >= DAILY_GOAL_MINUTES ||
    data.dailyWordsLearned.length >= DAILY_GOAL_WORDS
  )
}

export function ensureDayRollover(data: StreakData, today: string): StreakData {
  if (data.activeDate === today) {
    return data
  }
  if (data.activeDate === null) {
    return {
      ...data,
      activeDate: today,
    }
  }
  return {
    ...data,
    activeDate: today,
    dailyReadingMinutes: 0,
    dailyReadingSeconds: 0,
    dailyWordsLearned: [],
  }
}

export function evaluateDailyCompletion(
  inputData: StreakData,
  today: string,
): StreakData {
  const data = ensureDayRollover(inputData, today)

  if (!isDailyGoalMet(data)) {
    return data
  }

  // Already completed today — never increment twice on same day or refresh
  if (data.lastCompletedDate === today || data.completedDays.includes(today)) {
    return data
  }

  let nextStreak = 1
  let nextFreezes = data.streakFreezes
  let nextFrozenDays = data.frozenDays

  if (data.lastCompletedDate !== null) {
    const gap = diffDays(data.lastCompletedDate, today)

    if (gap <= 0) {
      return data
    }

    if (gap === 1) {
      nextStreak = data.currentStreak + 1
    } else if (gap === 2) {
      // Exactly one missed day: auto-use 1 freeze if available
      if (data.streakFreezes >= 1) {
        const missedDay = addDays(data.lastCompletedDate, 1)
        nextFreezes = data.streakFreezes - 1
        nextFrozenDays = data.frozenDays.includes(missedDay)
          ? data.frozenDays
          : [...data.frozenDays, missedDay]
        nextStreak = data.currentStreak + 1
      } else {
        nextStreak = 1
      }
    } else {
      // Two or more missed days in a row: freeze cannot cover, reset to 1
      nextStreak = 1
    }
  }

  const nextLongest = Math.max(data.longestStreak, nextStreak)
  const nextCompletedDays = data.completedDays.includes(today)
    ? data.completedDays
    : [...data.completedDays, today]

  return {
    ...data,
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastCompletedDate: today,
    streakFreezes: nextFreezes,
    frozenDays: nextFrozenDays,
    completedDays: nextCompletedDays,
  }
}

export function recordReadingSeconds(
  inputData: StreakData,
  addedSeconds: number,
  today: string,
): StreakData {
  const rolled = ensureDayRollover(inputData, today)
  const safeSeconds = Math.max(0, Math.floor(addedSeconds))
  const totalSeconds = rolled.dailyReadingSeconds + safeSeconds
  const totalMinutes = Math.floor(totalSeconds / 60)

  const updated: StreakData = {
    ...rolled,
    dailyReadingSeconds: totalSeconds,
    dailyReadingMinutes: Math.max(rolled.dailyReadingMinutes, totalMinutes),
  }

  return evaluateDailyCompletion(updated, today)
}

export function recordWordActivity(
  inputData: StreakData,
  word: string,
  today: string,
): StreakData {
  const rolled = ensureDayRollover(inputData, today)
  const normalized = word.trim().toLowerCase()
  if (!normalized) {
    return rolled
  }

  const nextWords = rolled.dailyWordsLearned.includes(normalized)
    ? rolled.dailyWordsLearned
    : [...rolled.dailyWordsLearned, normalized]

  const updated: StreakData = {
    ...rolled,
    dailyWordsLearned: nextWords,
  }

  return evaluateDailyCompletion(updated, today)
}

/**
 * Computes the streak number to display for `today` without mutating stored data.
 * Today is never treated as missed before the local day ends.
 */
export function getDisplayStreak(data: StreakData, today: string): number {
  if (data.currentStreak <= 0 || !data.lastCompletedDate) {
    return 0
  }

  const gap = diffDays(data.lastCompletedDate, today)
  if (gap <= 1) {
    return data.currentStreak
  }

  if (gap === 2) {
    return data.streakFreezes >= 1 ? data.currentStreak : 0
  }

  return 0
}
