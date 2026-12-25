import { useEffect, useState } from 'react'
import {
  createInitialStreakData,
  ensureDayRollover,
  getDisplayStreak,
  getLocalDateString,
} from '../services/streakService'
import {
  loadStreakData,
  subscribeStreak,
} from '../services/streakStorage'
import type { StreakData } from '../types/streak'

export function useStreak() {
  const [today, setToday] = useState(() => getLocalDateString())
  const [data, setData] = useState<StreakData>(() =>
    createInitialStreakData(today),
  )
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeStreak((nextData) => {
      if (active) {
        setData(nextData)
      }
    })

    loadStreakData()
      .then((loaded) => {
        if (active) setData(loaded)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    // Keep local date fresh if app stays open across midnight
    const midnightTimer = window.setInterval(() => {
      const currentDay = getLocalDateString()
      setToday((prev) => (prev === currentDay ? prev : currentDay))
    }, 30_000)

    return () => {
      active = false
      unsubscribe()
      window.clearInterval(midnightTimer)
    }
  }, [])

  const rolledData = ensureDayRollover(data, today)
  const displayStreak = getDisplayStreak(rolledData, today)

  return {
    data: rolledData,
    displayStreak,
    loading,
  }
}
