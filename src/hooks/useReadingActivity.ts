import { useCallback, useEffect, useRef } from 'react'
import { getLocalDateString } from '../services/streakService'
import {
  addReadingSecondsToStreak,
  rolloverStreakDay,
} from '../services/streakStorage'

const IDLE_TIMEOUT_MS = 60_000
const SAVE_INTERVAL_SECONDS = 15

export function useReadingActivity(enabled: boolean) {
  const lastActivityAtRef = useRef<number>(0)
  const unsavedSecondsRef = useRef<number>(0)
  const activeDayRef = useRef<string>(getLocalDateString())

  const flush = useCallback(() => {
    const secondsToSave = unsavedSecondsRef.current
    if (secondsToSave <= 0) return
    unsavedSecondsRef.current = 0
    void addReadingSecondsToStreak(secondsToSave)
  }, [])

  const markActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now()
  }, [])

  useEffect(() => {
    if (!enabled) return

    lastActivityAtRef.current = Date.now()
    activeDayRef.current = getLocalDateString()

    const handleUserActivity = () => {
      lastActivityAtRef.current = Date.now()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flush()
      } else {
        lastActivityAtRef.current = Date.now()
      }
    }

    const handlePageClose = () => {
      flush()
    }

    const tickInterval = window.setInterval(() => {
      const today = getLocalDateString()
      if (today !== activeDayRef.current) {
        // Midnight rollover while reader stays open
        flush()
        activeDayRef.current = today
        void rolloverStreakDay()
      }

      const isVisible = document.visibilityState === 'visible'
      const isActive = Date.now() - lastActivityAtRef.current <= IDLE_TIMEOUT_MS
      if (!isVisible || !isActive) {
        return
      }

      unsavedSecondsRef.current += 1
      if (unsavedSecondsRef.current >= SAVE_INTERVAL_SECONDS) {
        flush()
      }
    }, 1000)

    window.addEventListener('scroll', handleUserActivity, { passive: true })
    window.addEventListener('keydown', handleUserActivity)
    window.addEventListener('pointermove', handleUserActivity, { passive: true })
    window.addEventListener('touchstart', handleUserActivity, { passive: true })
    document.addEventListener('selectionchange', handleUserActivity)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', handlePageClose)
    window.addEventListener('beforeunload', handlePageClose)

    return () => {
      window.clearInterval(tickInterval)
      window.removeEventListener('scroll', handleUserActivity)
      window.removeEventListener('keydown', handleUserActivity)
      window.removeEventListener('pointermove', handleUserActivity)
      window.removeEventListener('touchstart', handleUserActivity)
      document.removeEventListener('selectionchange', handleUserActivity)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageClose)
      window.removeEventListener('beforeunload', handlePageClose)
      flush()
    }
  }, [enabled, flush])

  return { markActivity }
}
