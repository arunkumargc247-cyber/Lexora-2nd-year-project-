import localforage from 'localforage'
import { addDays, getLocalDateString } from './streakService'

export interface ReadingStatsData {
  dailySecondsByDate: Record<string, number>
  distinctLookedUpWords: string[]
}

const statsStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'reading_stats',
})

const STATS_KEY = 'history'

let statsWriteQueue: Promise<ReadingStatsData> = Promise.resolve({
  dailySecondsByDate: {},
  distinctLookedUpWords: [],
})

function emptyStats(): ReadingStatsData {
  return {
    dailySecondsByDate: {},
    distinctLookedUpWords: [],
  }
}

export async function loadReadingStats(): Promise<ReadingStatsData> {
  const stored = await statsStore.getItem<ReadingStatsData>(STATS_KEY)
  return stored ?? emptyStats()
}

function enqueueStatsUpdate(
  updater: (current: ReadingStatsData) => ReadingStatsData,
): Promise<ReadingStatsData> {
  const next = statsWriteQueue
    .catch(() => emptyStats())
    .then(async () => {
      const current = (await statsStore.getItem<ReadingStatsData>(STATS_KEY)) ?? emptyStats()
      const updated = updater(current)
      await statsStore.setItem(STATS_KEY, updated)
      return updated
    })

  statsWriteQueue = next
  return next
}

export function recordDailyReadingSeconds(
  dateStr: string,
  addedSeconds: number,
): Promise<ReadingStatsData> {
  const safeSeconds = Math.max(0, Math.floor(addedSeconds))
  if (safeSeconds <= 0) {
    return loadReadingStats()
  }

  return enqueueStatsUpdate((current) => ({
    ...current,
    dailySecondsByDate: {
      ...current.dailySecondsByDate,
      [dateStr]: (current.dailySecondsByDate[dateStr] ?? 0) + safeSeconds,
    },
  }))
}

export function recordDistinctWordLookup(word: string): Promise<ReadingStatsData> {
  const normalized = word.trim().toLowerCase()
  if (!normalized) {
    return loadReadingStats()
  }

  return enqueueStatsUpdate((current) => {
    if (current.distinctLookedUpWords.includes(normalized)) {
      return current
    }
    return {
      ...current,
      distinctLookedUpWords: [...current.distinctLookedUpWords, normalized],
    }
  })
}

export async function clearAllReadingStats(): Promise<void> {
  statsWriteQueue = Promise.resolve(emptyStats())
  await statsStore.removeItem(STATS_KEY)
}

export interface DailyChartPoint {
  date: string
  label: string
  minutes: number
}

export interface WeeklyChartPoint {
  weekStart: string
  label: string
  minutes: number
}

export function buildLast7DaysSeries(
  stats: ReadingStatsData,
  today: string = getLocalDateString(),
): DailyChartPoint[] {
  const points: DailyChartPoint[] = []
  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  for (let offset = -6; offset <= 0; offset += 1) {
    const dateStr = addDays(today, offset)
    const [year, month, day] = dateStr.split('-').map(Number)
    const utc = new Date(Date.UTC(year, month - 1, day))
    const label = `${weekdayNames[utc.getUTCDay()]} ${day}`
    const seconds = stats.dailySecondsByDate[dateStr] ?? 0
    points.push({
      date: dateStr,
      label,
      minutes: Math.floor(seconds / 60),
    })
  }

  return points
}

export function buildWeeklySeries(
  stats: ReadingStatsData,
  today: string = getLocalDateString(),
  weeksCount = 6,
): WeeklyChartPoint[] {
  const [ty, tm, td] = today.split('-').map(Number)
  const todayUtc = new Date(Date.UTC(ty, tm - 1, td))
  const mondayOffset = (todayUtc.getUTCDay() + 6) % 7
  const currentMonday = addDays(today, -mondayOffset)

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]

  const points: WeeklyChartPoint[] = []
  for (let w = -(weeksCount - 1); w <= 0; w += 1) {
    const weekStart = addDays(currentMonday, w * 7)
    let totalSeconds = 0
    for (let d = 0; d < 7; d += 1) {
      const dateStr = addDays(weekStart, d)
      totalSeconds += stats.dailySecondsByDate[dateStr] ?? 0
    }
    const [, month, day] = weekStart.split('-').map(Number)
    points.push({
      weekStart,
      label: `${monthNames[month - 1]} ${day}`,
      minutes: Math.floor(totalSeconds / 60),
    })
  }

  return points
}

export function getTotalReadingMinutes(stats: ReadingStatsData): number {
  const totalSeconds = Object.values(stats.dailySecondsByDate).reduce(
    (sum, sec) => sum + sec,
    0,
  )
  return Math.floor(totalSeconds / 60)
}
