import { ChevronLeft, ChevronRight, List } from 'lucide-react'

interface EpubControlsProps {
  chapterTitle: string
  tocOpen: boolean
  disabled?: boolean
  onToggleToc: () => void
  onPrevPage: () => void
  onNextPage: () => void
}

export function EpubControls({
  chapterTitle,
  tocOpen,
  disabled = false,
  onToggleToc,
  onPrevPage,
  onNextPage,
}: EpubControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Table of Contents Toggle */}
      <button
        type="button"
        onClick={onToggleToc}
        disabled={disabled}
        aria-expanded={tocOpen}
        aria-label="Table of contents"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
          tocOpen
            ? 'border-[#38BDF8] bg-[#38BDF8] text-[#0B0F19]'
            : 'border-[#263449] bg-[#182235] text-slate-200 hover:border-[#38BDF8]/60 hover:text-white'
        }`}
      >
        <List className="h-3.5 w-3.5" />
        <span>Contents</span>
      </button>

      {/* Current Chapter Name */}
      {chapterTitle && (
        <span
          data-testid="epub-chapter-name"
          title={chapterTitle}
          className="max-w-[140px] truncate rounded-md border border-[#263449] bg-[#182235] px-2.5 py-1 text-xs text-slate-300 sm:max-w-[200px]"
        >
          {chapterTitle}
        </span>
      )}

      {/* Previous / Next Page */}
      <div
        role="group"
        aria-label="Page navigation"
        className="inline-flex items-center overflow-hidden rounded-lg border border-[#263449] bg-[#182235]"
      >
        <button
          type="button"
          onClick={onPrevPage}
          disabled={disabled}
          aria-label="Previous page"
          className="px-2.5 py-1 text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="h-4 w-px bg-[#263449]" />
        <button
          type="button"
          onClick={onNextPage}
          disabled={disabled}
          aria-label="Next page"
          className="px-2.5 py-1 text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
