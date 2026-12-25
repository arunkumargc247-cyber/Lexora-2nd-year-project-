import localforage from 'localforage'
import type { StreakData } from '../types/streak'
import {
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

type StreakListener = (data: StreakData) => void
const listeners = new Set<StreakListener>()

let cachedStreak: StreakData | null = null
let writeQueue: Promise<StreakData> = Promise.resolve(createInitialStreakData())

function notify(data: StreakData): void {
  cachedStreak = data
  for (const listener of listeners) {
    listener(data)
  }
}

export function subscribeStreak(listener: StreakListener): () => void {
  listeners.add(listener)
  if (cachedStreak) {
    listener(cachedStreak)
  }
  return () => {
    listeners.delete(listener)
  }
}

export async function loadStreakData(): Promise<StreakData> {
  const today = getLocalDateString()
  const stored = await streakStore.getItem<StreakData>(STREAK_KEY)
  const base = stored ?? createInitialStreakData(today)
  const normalized = ensureDayRollover(base, today)

  if (!stored || normalized !== base) {
    await streakStore.setItem(STREAK_KEY, normalized)
  }

  notify(normalized)
  return normalized
}

function enqueueUpdate(
  updater: (current: StreakData, today: string) => StreakData,
): Promise<StreakData> {
  const nextOp = writeQueue
    .catch(() => createInitialStreakData(getLocalDateString()))
    .then(async () => {
      const today = getLocalDateString()
      const current =
        cachedStreak ??
        (await streakStore.getItem<StreakData>(STREAK_KEY)) ??
        createInitialStreakData(today)
      const updated = updater(current, today)
      await streakStore.setItem(STREAK_KEY, updated)
      notify(updated)
      return updated
    })

  writeQueue = nextOp
  return nextOp
}

export function addReadingSecondsToStreak(seconds: number): Promise<StreakData> {
  return enqueueUpdate((current, today) =>
    recordReadingSeconds(current, seconds, today),
  )
}

export function addWordToStreak(word: string): Promise<StreakData> {
  return enqueueUpdate((current, today) =>
    recordWordActivity(current, word, today),
  )
}

export function rolloverStreakDay(): Promise<StreakData> {
  return enqueueUpdate((current, today) => ensureDayRollover(current, today))
}
