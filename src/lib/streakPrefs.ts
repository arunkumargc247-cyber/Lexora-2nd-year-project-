const STREAK_NOTIFICATIONS_KEY = 'lexora_streak_notifications_v1'

type PrefListener = (enabled: boolean) => void
const prefListeners = new Set<PrefListener>()

export function loadStreakNotificationsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(STREAK_NOTIFICATIONS_KEY)
    if (raw === null) return true
    return raw === 'true'
  } catch {
    return true
  }
}

export function saveStreakNotificationsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STREAK_NOTIFICATIONS_KEY, String(enabled))
  } catch {
    // Ignore storage errors
  }
  for (const listener of prefListeners) {
    listener(enabled)
  }
}

export function subscribeStreakNotifications(listener: PrefListener): () => void {
  prefListeners.add(listener)
  return () => {
    prefListeners.delete(listener)
  }
}
