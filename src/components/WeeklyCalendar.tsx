import { Flame, Snowflake } from 'lucide-react'
import { addDays } from '../services/streakService'

interface WeeklyCalendarProps {
  today: string
  completedDays: string[]
  frozenDays: string[]
}

const WEEKDAYS = [
  { short: 'M', full: 'Monday' },
  { short: 'T', full: 'Tuesday' },
  { short: 'W', full: 'Wednesday' },
  { short: 'T', full: 'Thursday' },
  { short: 'F', full: 'Friday' },
  { short: 'S', full: 'Saturday' },
  { short: 'S', full: 'Sunday' },
] as const

function getMondayOfWeek(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  const utcDate = new Date(Date.UTC(year, month - 1, day))
  const dayOfWeek = utcDate.getUTCDay() // 0 = Sun, 1 = Mon, ...
  const mondayOffset = (dayOfWeek + 6) % 7
  return addDays(dateStr, -mondayOffset)
}

export function WeeklyCalendar({
  today,
  completedDays,
  frozenDays,
}: WeeklyCalendarProps) {
  const monday = getMondayOfWeek(today)

  const days = WEEKDAYS.map((weekday, index) => {
    const dateStr = addDays(monday, index)
    const dayNumber = Number(dateStr.slice(8, 10))
    const isToday = dateStr === today
    const isCompleted = completedDays.includes(dateStr)
    const isFrozen = frozenDays.includes(dateStr)
    const isPastIncomplete = dateStr < today && !isCompleted && !isFrozen
    const isUpcoming = dateStr > today

    let statusText = 'In progress'
    if (isCompleted) statusText = isToday ? 'Today, Completed' : 'Completed'
    else if (isFrozen) statusText = 'Frozen'
    else if (isToday) statusText = 'Today, In progress'
    else if (isPastIncomplete) statusText = 'Incomplete'
    else if (isUpcoming) statusText = 'Upcoming'

    return {
      ...weekday,
      dateStr,
      dayNumber,
      isToday,
      isCompleted,
      isFrozen,
      isPastIncomplete,
      isUpcoming,
      statusText,
    }
  })

  return (
    <div className="space-y-3" data-testid="weekly-calendar">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((day) => (
          <div
            key={day.dateStr}
            aria-label={`${day.full} ${day.dateStr}: ${day.statusText}`}
            className={`flex flex-col items-center rounded-lg border px-1 py-2 text-center transition-colors ${
              day.isToday
                ? day.isCompleted
                  ? 'border-[#F97316] bg-[#F97316]/10 ring-2 ring-[#F97316]/50'
                  : 'border-[#38BDF8] bg-[#38BDF8]/10 ring-2 ring-[#38BDF8]/40'
                : day.isCompleted
                  ? 'border-[#F97316]/40 bg-[#F97316]/10'
                  : day.isFrozen
                    ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10'
                    : day.isUpcoming
                      ? 'border-[#263449]/60 bg-[#0B0F19]/40 opacity-50'
                      : 'border-[#263449] bg-[#0B0F19]/70'
            }`}
          >
            <span className="text-[11px] font-semibold text-slate-400">
              {day.short}
            </span>

            <div className="my-1.5 flex h-6 w-6 items-center justify-center">
              {day.isCompleted ? (
                <Flame
                  aria-hidden="true"
                  className="h-4 w-4"
                  color="#F97316"
                  fill="#F97316"
                />
              ) : day.isFrozen ? (
                <Snowflake
                  aria-hidden="true"
                  className="h-4 w-4 text-[#38BDF8]"
                />
              ) : day.isToday ? (
                <span className="text-[10px] font-semibold uppercase text-[#38BDF8]">
                  Now
                </span>
              ) : day.isUpcoming ? (
                <span className="text-xs text-slate-500">·</span>
              ) : (
                <span className="text-xs text-slate-500">—</span>
              )}
            </div>

            <span className="font-mono text-[11px] text-slate-300">
              {day.dayNumber}
            </span>
          </div>
        ))}
      </div>

      {/* Accessible Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Flame
            aria-hidden="true"
            className="h-3.5 w-3.5"
            color="#F97316"
            fill="#F97316"
          />
          Completed
        </span>
        <span className="inline-flex items-center gap-1">
          <Snowflake aria-hidden="true" className="h-3.5 w-3.5 text-[#38BDF8]" />
          Frozen
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm border border-[#38BDF8] bg-[#38BDF8]/20" />
          Today
        </span>
        <span className="inline-flex items-center gap-1">
          <span>—</span> Incomplete past
        </span>
        <span className="inline-flex items-center gap-1 opacity-70">
          <span>·</span> Upcoming
        </span>
      </div>
    </div>
  )
}
