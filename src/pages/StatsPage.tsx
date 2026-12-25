import {
  Archive,
  Award,
  BarChart3,
  BookCheck,
  BookOpen,
  Clock,
  Flame,
  Search,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLibrary } from '../hooks/useLibrary'
import { useStreak } from '../hooks/useStreak'
import {
  buildLast7DaysSeries,
  buildWeeklySeries,
  getTotalReadingMinutes,
  loadReadingStats,
  type ReadingStatsData,
} from '../services/statsStorage'
import { getVocabularyCount } from '../services/vocabularyService'

type ChartView = 'daily' | 'weekly'

export function StatsPage() {
  const { books, loading: booksLoading } = useLibrary()
  const { data: streakData, displayStreak, today } = useStreak()

  const [stats, setStats] = useState<ReadingStatsData>({
    dailySecondsByDate: {},
    distinctLookedUpWords: [],
  })
  const [vocabCount, setVocabCount] = useState<number | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [chartView, setChartView] = useState<ChartView>('daily')

  useEffect(() => {
    let active = true
    Promise.all([loadReadingStats(), getVocabularyCount()])
      .then(([loadedStats, count]) => {
        if (active) {
          setStats(loadedStats)
          setVocabCount(count)
        }
      })
      .finally(() => {
        if (active) setStatsLoading(false)
      })
    return () => {
      active = false
    }
  }, [streakData.dailyReadingSeconds, streakData.dailyWordsLearned.length])

  const loading = booksLoading || statsLoading

  const totalReadingMinutes = getTotalReadingMinutes(stats)
  const booksOpened = books.filter((b) => b.lastOpenedAt !== null).length
  const booksCompleted = books.filter((b) => b.progress >= 95).length
  const wordsLookedUp = stats.distinctLookedUpWords.length
  const vocabularySaved = vocabCount ?? 0

  const dailySeries = buildLast7DaysSeries(stats, today)
  const weeklySeries = buildWeeklySeries(stats, today, 6)
  const activeSeries = chartView === 'daily' ? dailySeries : weeklySeries
  const maxMinutes = Math.max(0, ...activeSeries.map((p) => p.minutes))
  const hasChartActivity = activeSeries.some((p) => p.minutes > 0)

  const metricCards = [
    {
      label: 'Total Reading Time',
      value: loading ? '—' : `${totalReadingMinutes} min`,
      icon: Clock,
      accent: 'text-[#38BDF8]',
    },
    {
      label: 'Books Opened',
      value: loading ? '—' : String(booksOpened),
      icon: BookOpen,
      accent: 'text-[#38BDF8]',
    },
    {
      label: 'Books Completed (≥95%)',
      value: loading ? '—' : String(booksCompleted),
      icon: BookCheck,
      accent: 'text-emerald-400',
    },
    {
      label: 'Words Looked Up',
      value: loading ? '—' : String(wordsLookedUp),
      icon: Search,
      accent: 'text-[#38BDF8]',
    },
    {
      label: 'Vocabulary Saved',
      value: loading ? '—' : String(vocabularySaved),
      icon: Archive,
      accent: 'text-[#38BDF8]',
    },
    {
      label: 'Current Streak',
      value: loading ? '—' : `${displayStreak} ${displayStreak === 1 ? 'day' : 'days'}`,
      icon: Flame,
      accent: 'text-[#F97316]',
    },
    {
      label: 'Longest Streak',
      value: loading
        ? '—'
        : `${streakData.longestStreak} ${streakData.longestStreak === 1 ? 'day' : 'days'}`,
      icon: Award,
      accent: 'text-[#F97316]',
    },
  ]

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Reading Stats
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Real reading activity, vocabulary growth, and streak milestones
            recorded on this device.
          </p>
        </div>

        <Link
          to="/library"
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
        >
          Open Library
        </Link>
      </header>

      {/* Metrics Grid */}
      <section aria-label="Reading summary metrics">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {metricCards.map(({ label, value, icon: Icon, accent }) => (
            <div
              key={label}
              className="rounded-xl border border-[#263449] bg-[#182235] p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {label}
                </span>
                <Icon className={`h-4 w-4 shrink-0 ${accent}`} />
              </div>
              <p className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                {value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Daily & Weekly Bar Chart */}
      <section className="rounded-xl border border-[#263449] bg-[#182235] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-[#38BDF8]" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Reading Activity
              </h2>
              <p className="text-xs text-slate-400">
                {chartView === 'daily'
                  ? 'Minutes read per day over the last 7 days'
                  : 'Total minutes read per week (Monday–Sunday)'}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Chart timeframe"
            className="inline-flex rounded-lg border border-[#263449] bg-[#0B0F19] p-0.5 text-xs"
          >
            <button
              type="button"
              aria-pressed={chartView === 'daily'}
              onClick={() => setChartView('daily')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                chartView === 'daily'
                  ? 'bg-[#38BDF8] text-[#0B0F19]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Daily (7d)
            </button>
            <button
              type="button"
              aria-pressed={chartView === 'weekly'}
              onClick={() => setChartView('weekly')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                chartView === 'weekly'
                  ? 'bg-[#38BDF8] text-[#0B0F19]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Weekly (6w)
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-6 h-52 animate-pulse rounded-lg bg-[#0B0F19]/60" />
        ) : !hasChartActivity ? (
          <div className="mt-6 rounded-xl border border-dashed border-[#263449] bg-[#0B0F19]/50 px-6 py-12 text-center">
            <Clock className="mx-auto h-8 w-8 text-slate-500" />
            <h3 className="mt-3 text-base font-semibold text-white">
              No reading activity recorded yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
              Active reading minutes are tracked while you read a book in the
              app. Open a book in your Library to start building your chart.
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <svg
              role="img"
              aria-label={
                chartView === 'daily'
                  ? 'Daily reading minutes bar chart for the last 7 days'
                  : 'Weekly reading minutes bar chart for the last 6 weeks'
              }
              viewBox="0 0 640 220"
              className="h-56 w-full min-w-[460px]"
            >
              {/* Horizontal Guide Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 175 - ratio * 135
                return (
                  <line
                    key={ratio}
                    x1="36"
                    y1={y}
                    x2="624"
                    y2={y}
                    stroke="#263449"
                    strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                )
              })}

              {/* Bars */}
              {activeSeries.map((point, index) => {
                const slotWidth = 588 / activeSeries.length
                const barWidth = Math.min(44, slotWidth * 0.56)
                const x = 36 + index * slotWidth + (slotWidth - barWidth) / 2
                const height =
                  maxMinutes > 0
                    ? Math.max(point.minutes > 0 ? 6 : 0, (point.minutes / maxMinutes) * 135)
                    : 0
                const y = 175 - height

                return (
                  <g key={point.label}>
                    <title>{`${point.label}: ${point.minutes} min`}</title>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx="5"
                      fill={point.minutes > 0 ? '#38BDF8' : '#263449'}
                    />
                    {point.minutes > 0 && (
                      <text
                        x={x + barWidth / 2}
                        y={Math.max(16, y - 6)}
                        textAnchor="middle"
                        fill="#E2E8F0"
                        fontSize="11"
                        fontFamily="ui-monospace, monospace"
                      >
                        {point.minutes}m
                      </text>
                    )}
                    <text
                      x={x + barWidth / 2}
                      y="198"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="11"
                    >
                      {point.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        )}
      </section>
    </div>
  )
}
