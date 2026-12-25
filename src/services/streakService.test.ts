import { describe, expect, it } from 'vitest'
import {
  addDays,
  createInitialStreakData,
  diffDays,
  evaluateDailyCompletion,
  getDisplayStreak,
  getLocalDateString,
  recordReadingSeconds,
  recordWordActivity,
  subtractDays,
} from './streakService'

describe('streakService date helpers', () => {
  it('formats local date YYYY-MM-DD using local calendar fields', () => {
    const localMorning = new Date(2026, 0, 5, 0, 30, 0)
    expect(getLocalDateString(localMorning)).toBe('2026-01-05')
  })

  it('handles month, year, leap-day, and DST-safe calendar arithmetic', () => {
    // Month boundary
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(subtractDays('2026-03-01', 1)).toBe('2026-02-28')

    // Year boundary
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(subtractDays('2026-01-01', 1)).toBe('2025-12-31')

    // Leap year
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01')
    expect(subtractDays('2024-03-01', 1)).toBe('2024-02-29')

    // US DST spring-forward / fall-back dates
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
    expect(diffDays('2026-03-07', '2026-03-10')).toBe(3)
    expect(diffDays('2026-10-31', '2026-11-03')).toBe(3)
  })
})

describe('streakService rules', () => {
  it('starts the streak at 1 on first completion via 5 minutes reading', () => {
    const initial = createInitialStreakData('2026-05-10')
    const afterFourMin = recordReadingSeconds(initial, 240, '2026-05-10')
    expect(afterFourMin.currentStreak).toBe(0)
    expect(afterFourMin.dailyReadingMinutes).toBe(4)

    const afterFiveMin = recordReadingSeconds(afterFourMin, 60, '2026-05-10')
    expect(afterFiveMin.dailyReadingMinutes).toBe(5)
    expect(afterFiveMin.currentStreak).toBe(1)
    expect(afterFiveMin.longestStreak).toBe(1)
    expect(afterFiveMin.lastCompletedDate).toBe('2026-05-10')
    expect(afterFiveMin.completedDays).toEqual(['2026-05-10'])
  })

  it('starts the streak at 1 on 5 distinct lowercase words and deduplicates repeats', () => {
    let state = createInitialStreakData('2026-05-10')
    state = recordWordActivity(state, 'Freedom', '2026-05-10')
    state = recordWordActivity(state, 'freedom', '2026-05-10') // lookup + save same word
    state = recordWordActivity(state, '  FREEDOM ', '2026-05-10')
    expect(state.dailyWordsLearned).toEqual(['freedom'])
    expect(state.currentStreak).toBe(0)

    state = recordWordActivity(state, 'heart', '2026-05-10')
    state = recordWordActivity(state, 'spring', '2026-05-10')
    state = recordWordActivity(state, 'window', '2026-05-10')
    expect(state.currentStreak).toBe(0)

    state = recordWordActivity(state, 'joy', '2026-05-10')
    expect(state.dailyWordsLearned).toHaveLength(5)
    expect(state.currentStreak).toBe(1)
    expect(state.longestStreak).toBe(1)
  })

  it('does not increment again on same-day repeat or page refresh', () => {
    let state = createInitialStreakData('2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-10')
    expect(state.currentStreak).toBe(1)

    // Same-day repeat via words and extra reading
    state = recordWordActivity(state, 'alpha', '2026-05-10')
    state = recordWordActivity(state, 'beta', '2026-05-10')
    state = recordWordActivity(state, 'gamma', '2026-05-10')
    state = recordWordActivity(state, 'delta', '2026-05-10')
    state = recordWordActivity(state, 'epsilon', '2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-10')

    // Simulated refresh re-evaluating completion on the same day
    const afterRefresh = evaluateDailyCompletion(state, '2026-05-10')
    expect(afterRefresh.currentStreak).toBe(1)
    expect(afterRefresh.longestStreak).toBe(1)
    expect(afterRefresh.completedDays).toEqual(['2026-05-10'])
  })

  it('increments streak across consecutive days including month, year, and leap boundaries', () => {
    let state = createInitialStreakData('2024-02-28')
    state = recordReadingSeconds(state, 300, '2024-02-28')
    expect(state.currentStreak).toBe(1)

    state = recordReadingSeconds(state, 300, '2024-02-29')
    expect(state.currentStreak).toBe(2)

    state = recordReadingSeconds(state, 300, '2024-03-01')
    expect(state.currentStreak).toBe(3)

    // Month boundary
    let monthState = createInitialStreakData('2026-01-31')
    monthState = recordReadingSeconds(monthState, 300, '2026-01-31')
    monthState = recordReadingSeconds(monthState, 300, '2026-02-01')
    expect(monthState.currentStreak).toBe(2)

    // Year boundary
    let yearState = createInitialStreakData('2025-12-31')
    yearState = recordReadingSeconds(yearState, 300, '2025-12-31')
    yearState = recordReadingSeconds(yearState, 300, '2026-01-01')
    expect(yearState.currentStreak).toBe(2)
  })

  it('automatically uses 1 freeze for exactly one missed day and continues streak', () => {
    let state = createInitialStreakData('2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-11')
    expect(state.currentStreak).toBe(2)
    expect(state.streakFreezes).toBe(1)

    // Skip 2026-05-12, complete on 2026-05-13
    state = recordReadingSeconds(state, 300, '2026-05-13')
    expect(state.currentStreak).toBe(3)
    expect(state.longestStreak).toBe(3)
    expect(state.streakFreezes).toBe(0)
    expect(state.frozenDays).toEqual(['2026-05-12'])
    expect(state.completedDays).toEqual(['2026-05-10', '2026-05-11', '2026-05-13'])
  })

  it('resets streak to 1 on one missed day when no freeze is available', () => {
    let state = createInitialStreakData('2026-05-10')
    state = { ...state, streakFreezes: 0 }
    state = recordReadingSeconds(state, 300, '2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-11')
    expect(state.currentStreak).toBe(2)

    // Skip 2026-05-12 with 0 freezes
    state = recordReadingSeconds(state, 300, '2026-05-13')
    expect(state.currentStreak).toBe(1)
    expect(state.longestStreak).toBe(2)
    expect(state.frozenDays).toEqual([])
  })

  it('breaks streak on two missed days even when a freeze is available without spending it', () => {
    let state = createInitialStreakData('2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-11')
    expect(state.currentStreak).toBe(2)
    expect(state.streakFreezes).toBe(1)

    // Miss 2026-05-12 and 2026-05-13, complete on 2026-05-14
    state = recordReadingSeconds(state, 300, '2026-05-14')
    expect(state.currentStreak).toBe(1)
    expect(state.longestStreak).toBe(2)
    expect(state.streakFreezes).toBe(1)
    expect(state.frozenDays).toEqual([])
  })

  it('updates longestStreak only when currentStreak exceeds it', () => {
    let state = createInitialStreakData('2026-05-01')
    state = recordReadingSeconds(state, 300, '2026-05-01')
    state = recordReadingSeconds(state, 300, '2026-05-02')
    state = recordReadingSeconds(state, 300, '2026-05-03')
    expect(state.longestStreak).toBe(3)

    // Break streak
    state = recordReadingSeconds(state, 300, '2026-05-07')
    expect(state.currentStreak).toBe(1)
    expect(state.longestStreak).toBe(3)

    // Rebuild past 3 -> 4
    state = recordReadingSeconds(state, 300, '2026-05-08')
    state = recordReadingSeconds(state, 300, '2026-05-09')
    state = recordReadingSeconds(state, 300, '2026-05-10')
    expect(state.currentStreak).toBe(4)
    expect(state.longestStreak).toBe(4)
  })

  it('computes display streak accurately without mutating stored data', () => {
    let state = createInitialStreakData('2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-10')
    state = recordReadingSeconds(state, 300, '2026-05-11')
    expect(state.currentStreak).toBe(2)

    // Same day or next day (today not missed yet)
    expect(getDisplayStreak(state, '2026-05-11')).toBe(2)
    expect(getDisplayStreak(state, '2026-05-12')).toBe(2)

    // One missed day (2026-05-12), today is 2026-05-13, freeze available -> still alive
    expect(getDisplayStreak(state, '2026-05-13')).toBe(2)

    // One missed day, 0 freezes -> broken
    const noFreezeState = { ...state, streakFreezes: 0 }
    expect(getDisplayStreak(noFreezeState, '2026-05-13')).toBe(0)
    expect(noFreezeState.currentStreak).toBe(2) // stored data untouched

    // Two missed days even with freeze -> broken
    expect(getDisplayStreak(state, '2026-05-14')).toBe(0)
    expect(state.currentStreak).toBe(2)
  })
})
