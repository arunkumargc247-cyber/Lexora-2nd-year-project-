import { useCallback, useEffect, useState } from 'react'
import {
  createInitialStreakData,
  ensureDayRollover,
  getDisplayStreak,
  getLocalDateString,
  isDailyGoalMet,
} from '../services/streakService'
import {
  acknowledgeFreezeNotice,
  getEffectiveToday,
  loadStreakData,
  markStreakCelebrated,
  subscribeStreak,
  type StreakStoreSnapshot,
} from '../services/streakStorage'

export function useStreak() {
  const [snapshot, setSnapshot] = useState<StreakStoreSnapshot>(() => {
    const today = getEffectiveToday()
    return {
      data: createInitialStreakData(today),
      today,
      celebratedDate: null,
      acknowledgedFreezeDate: null,
      simulatedEvening: false,
    }
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeStreak((nextSnap) => {
      if (active) {
        setSnapshot(nextSnap)
      }
    })

    loadStreakData()
      .then((loaded) => {
        if (active) setSnapshot(loaded)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    // Detect real midnight rollover when app remains open
    const midnightTimer = window.setInterval(() => {
      const realToday = getLocalDateString()
      const effective = getEffectiveToday()
      setSnapshot((prev) => {
        if (prev.today === effective) return prev
        return {
          ...prev,
          today: effective || realToday,
        }
      })
    }, 30_000)

    return () => {
      active = false
      unsubscribe()
      window.clearInterval(midnightTimer)
    }
  }, [])

  const rolledData = ensureDayRollover(snapshot.data, snapshot.today)
  const displayStreak = getDisplayStreak(rolledData, snapshot.today)
  const goalComplete = isDailyGoalMet(rolledData)

  const shouldCelebrate =
    !loading &&
    goalComplete &&
    rolledData.lastCompletedDate === snapshot.today &&
    snapshot.celebratedDate !== snapshot.today &&
    displayStreak > 0

  const latestFrozenDay =
    rolledData.frozenDays.length > 0
      ? rolledData.frozenDays[rolledData.frozenDays.length - 1]
      : null

  const shouldShowFreezeNotice =
    !loading &&
    latestFrozenDay !== null &&
    snapshot.acknowledgedFreezeDate !== latestFrozenDay

  const dismissCelebration = useCallback(() => {
    void markStreakCelebrated(snapshot.today)
  }, [snapshot.today])

  const dismissFreezeNotice = useCallback(() => {
    if (latestFrozenDay) {
      void acknowledgeFreezeNotice(latestFrozenDay)
    }
  }, [latestFrozenDay])

  return {
    data: rolledData,
    today: snapshot.today,
    displayStreak,
    goalComplete,
    shouldCelebrate,
    latestFrozenDay,
    shouldShowFreezeNotice,
    simulatedEvening: snapshot.simulatedEvening,
    loading,
    dismissCelebration,
    dismissFreezeNotice,
  }
}
