import type { BookFormat } from '../types/book'

interface BookCoverProps {
  title: string
  author: string
  format: BookFormat
  seed: string
  compact?: boolean
}

const COVER_PALETTES = [
  {
    bg: 'from-[#0F2942] via-[#132238] to-[#0B0F19]',
    accent: '#38BDF8',
    ring: 'rgba(56, 189, 248, 0.25)',
  },
  {
    bg: 'from-[#1E1B4B] via-[#172038] to-[#0B0F19]',
    accent: '#818CF8',
    ring: 'rgba(129, 140, 248, 0.25)',
  },
  {
    bg: 'from-[#063A36] via-[#102533] to-[#0B0F19]',
    accent: '#2DD4BF',
    ring: 'rgba(45, 212, 191, 0.25)',
  },
  {
    bg: 'from-[#3B1D3B] via-[#1D1B32] to-[#0B0F19]',
    accent: '#F472B6',
    ring: 'rgba(244, 114, 182, 0.25)',
  },
  {
    bg: 'from-[#3F2612] via-[#221D28] to-[#0B0F19]',
    accent: '#FBBF24',
    ring: 'rgba(251, 191, 36, 0.25)',
  },
  {
    bg: 'from-[#12314A] via-[#162338] to-[#0B0F19]',
    accent: '#60A5FA',
    ring: 'rgba(96, 165, 250, 0.25)',
  },
] as const

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

export function BookCover({
  title,
  author,
  format,
  seed,
  compact = false,
}: BookCoverProps) {
  const hash = hashString(`${seed}:${title}`)
  const palette = COVER_PALETTES[hash % COVER_PALETTES.length]
  const circleOffset = 48 + (hash % 40)

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-lg border border-[#263449] bg-gradient-to-br ${palette.bg} ${
        compact ? 'h-32 w-24 p-2.5 shrink-0' : 'aspect-[3/4] w-full p-4'
      }`}
    >
      {/* Subtle generated geometric SVG motif */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
        viewBox="0 0 200 260"
        preserveAspectRatio="none"
      >
        <circle
          cx={160}
          cy={circleOffset}
          r={68}
          fill="none"
          stroke={palette.ring}
          strokeWidth="1.5"
        />
        <circle
          cx={160}
          cy={circleOffset}
          r={42}
          fill="none"
          stroke={palette.ring}
          strokeWidth="1"
        />
        <line
          x1="0"
          y1="210"
          x2="200"
          y2="180"
          stroke={palette.ring}
          strokeWidth="1"
        />
      </svg>

      {/* Left spine highlight */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: palette.accent }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono font-semibold uppercase tracking-wider ${
            compact ? 'text-[9px]' : 'text-[10px]'
          }`}
          style={{
            borderColor: palette.ring,
            color: palette.accent,
            backgroundColor: 'rgba(11, 15, 25, 0.55)',
          }}
        >
          {format}
        </span>
      </div>

      <div className="relative z-10 space-y-1">
        <h3
          className={`font-semibold leading-snug text-slate-100 line-clamp-3 ${
            compact ? 'text-xs' : 'text-base'
          }`}
        >
          {title}
        </h3>
        {!compact && (
          <p className="truncate text-xs text-slate-400">{author}</p>
        )}
      </div>
    </div>
  )
}
