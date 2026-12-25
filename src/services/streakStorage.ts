import localforage from 'localforage'
import type { StreakData } from '../types/streak'
import {
  clearAllReadingStats,
  recordDailyReadingSeconds,
  recordDistinctWordLookup,
} from './statsStorage'
import {
  addDays,
  createInitialStreakData,
  ensureDayRollover,
  getLocalDateString,
  recordReadingSeconds,
  recordWordActivity,
} from './streakService'

const streakStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'streak_state',
})

const STREAK_KEY = 'current'
const CELEBRATED_DATE_KEY = 'celebratedDate'
const ACK_FREEZE_DATE_KEY = 'acknowledgedFreezeDate'

export interface StreakStoreSnapshot {
  data: StreakData
  today: string
  celebratedDate: string | null
  acknowledgedFreezeDate: string | null
  simulatedEvening: boolean
}

type SnapshotListener = (snapshot: StreakStoreSnapshot) => void
const listeners = new Set<SnapshotListener>()

let devSimulatedDate: string | null = null
let devSimulatedEvening = false

let cachedSnapshot: StreakStoreSnapshot | null = null
let writeQueue: Promise<StreakStoreSnapshot> = Promise.resolve({
  data: createInitialStreakData(),
  today: getLocalDateString(),
  celebratedDate: null,
  acknowledgedFreezeDate: null,
  simulatedEvening: false,
})

export function getEffectiveToday(): string {
  if (import.meta.env.DEV && devSimulatedDate) {
    return devSimulatedDate
  }
  return getLocalDateString()
}

function notify(snapshot: StreakStoreSnapshot): void {
  cachedSnapshot = snapshot
  for (const listener of listeners) {
    listener(snapshot)
  }
}

export function subscribeStreak(listener: SnapshotListener): () => void {
  listeners.add(listener)
  if (cachedSnapshot) {
    listener(cachedSnapshot)
  }
  return () => {
    listeners.delete(listener)
  }
}

export async function loadStreakData(): Promise<StreakStoreSnapshot> {
  const today = getEffectiveToday()
  const [stored, celebratedDate, acknowledgedFreezeDate] = await Promise.all([
    streakStore.getItem<StreakData>(STREAK_KEY),
    streakStore.getItem<string>(CELEBRATED_DATE_KEY),
    streakStore.getItem<string>(ACK_FREEZE_DATE_KEY),
  ])

  const base = stored ?? createInitialStreakData(today)
  const normalized = ensureDayRollover(base, today)

  if (!stored || normalized !== base) {
    await streakStore.setItem(STREAK_KEY, normalized)
  }

  const snapshot: StreakStoreSnapshot = {
    data: normalized,
    today,
    celebratedDate: celebratedDate ?? null,
    acknowledgedFreezeDate: acknowledgedFreezeDate ?? null,
    simulatedEvening: import.meta.env.DEV ? devSimulatedEvening : false,
  }
  notify(snapshot)
  return snapshot
}

function enqueueUpdate(
  updater: (current: StreakData, today: string) => StreakData,
): Promise<StreakStoreSnapshot> {
  const nextOp = writeQueue
    .catch(() => ({
      data: createInitialStreakData(getEffectiveToday()),
      today: getEffectiveToday(),
      celebratedDate: null,
      acknowledgedFreezeDate: null,
      simulatedEvening: false,
    }))
    .then(async () => {
      const today = getEffectiveToday()
      const [stored, celebratedDate, acknowledgedFreezeDate] =
        await Promise.all([
          streakStore.getItem<StreakData>(STREAK_KEY),
          streakStore.getItem<string>(CELEBRATED_DATE_KEY),
          streakStore.getItem<string>(ACK_FREEZE_DATE_KEY),
        ])

      const current =
        cachedSnapshot?.data ?? stored ?? createInitialStreakData(today)
      const updated = updater(current, today)
      await streakStore.setItem(STREAK_KEY, updated)

      const snapshot: StreakStoreSnapshot = {
        data: updated,
        today,
        celebratedDate: celebratedDate ?? null,
        acknowledgedFreezeDate: acknowledgedFreezeDate ?? null,
        simulatedEvening: import.meta.env.DEV ? devSimulatedEvening : false,
      }
      notify(snapshot)
      return snapshot
    })

  writeQueue = nextOp
  return nextOp
}

export async function addReadingSecondsToStreak(
  seconds: number,
): Promise<StreakData> {
  const today = getEffectiveToday()
  const [snap] = await Promise.all([
    enqueueUpdate((current, day) => recordReadingSeconds(current, seconds, day)),
    recordDailyReadingSeconds(today, seconds),
  ])
  return snap.data
}

export async function addWordToStreak(word: string): Promise<StreakData> {
  const [snap] = await Promise.all([
    enqueueUpdate((current, today) => recordWordActivity(current, word, today)),
    recordDistinctWordLookup(word),
  ])
  return snap.data
}

export async function clearStreakAndStats(): Promise<void> {
  devSimulatedDate = null
  devSimulatedEvening = false
  const today = getLocalDateString()
  const fresh = createInitialStreakData(today)
  await Promise.all([
    streakStore.setItem(STREAK_KEY, fresh),
    streakStore.removeItem(CELEBRATED_DATE_KEY),
    streakStore.removeItem(ACK_FREEZE_DATE_KEY),
    clearAllReadingStats(),
  ])
  notify({
    data: fresh,
    today,
    celebratedDate: null,
    acknowledgedFreezeDate: null,
    simulatedEvening: false,
  })
}

export async function rolloverStreakDay(): Promise<StreakData> {
  const snap = await enqueueUpdate((current, today) =>
    ensureDayRollover(current, today),
  )
  return snap.data
}

export async function markStreakCelebrated(dateStr: string): Promise<void> {
  await streakStore.setItem(CELEBRATED_DATE_KEY, dateStr)
  if (cachedSnapshot) {
    notify({
      ...cachedSnapshot,
      celebratedDate: dateStr,
    })
  }
}

export async function acknowledgeFreezeNotice(dateStr: string): Promise<void> {
  await streakStore.setItem(ACK_FREEZE_DATE_KEY, dateStr)
  if (cachedSnapshot) {
    notify({
      ...cachedSnapshot,
      acknowledgedFreezeDate: dateStr,
    })
  }
}

// Dev-only simulator helpers (completely tree-shaken in production builds)
export async function devAdvanceDays(days: number): Promise<void> {
  if (!import.meta.env.DEV) return
  const baseDate = getEffectiveToday()
  devSimulatedDate = addDays(baseDate, days)
  await loadStreakData()
}

export async function devToggleSimulatedEvening(): Promise<void> {
  if (!import.meta.env.DEV) return
  devSimulatedEvening = !devSimulatedEvening
  await loadStreakData()
}

export async function devResetStreakData(): Promise<void> {
  if (!import.meta.env.DEV) return
  devSimulatedDate = null
  devSimulatedEvening = false
  const today = getLocalDateString()
  const fresh = createInitialStreakData(today)
  await Promise.all([
    streakStore.setItem(STREAK_KEY, fresh),
    streakStore.removeItem(CELEBRATED_DATE_KEY),
    streakStore.removeItem(ACK_FREEZE_DATE_KEY),
  ])
  notify({
    data: fresh,
    today,
    celebratedDate: null,
    acknowledgedFreezeDate: null,
    simulatedEvening: false,
  })
}
