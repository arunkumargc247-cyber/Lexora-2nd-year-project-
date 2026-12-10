import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useState } from 'react'

export const MIN_PDF_ZOOM = 0.5
export const MAX_PDF_ZOOM = 3.0
export const PDF_ZOOM_STEP = 0.25

interface PdfControlsProps {
  currentPage: number
  numPages: number
  effectiveZoom: number
  fitToWidth: boolean
  disabled?: boolean
  onPageChange: (page: number) => void
  onZoomChange: (zoom: number) => void
  onToggleFitToWidth: () => void
}

export function PdfControls({
  currentPage,
  numPages,
  effectiveZoom,
  fitToWidth,
  disabled = false,
  onPageChange,
  onZoomChange,
  onToggleFitToWidth,
}: PdfControlsProps) {
  const [editingDraft, setEditingDraft] = useState<string | null>(null)
  const pageDraft = editingDraft ?? String(currentPage)

  const commitPageDraft = () => {
    if (numPages <= 0) {
      setEditingDraft(null)
      return
    }
    const parsed = Number.parseInt(pageDraft.trim(), 10)
    setEditingDraft(null)
    if (Number.isNaN(parsed)) {
      return
    }
    const clamped = Math.max(1, Math.min(numPages, parsed))
    if (clamped !== currentPage) {
      onPageChange(clamped)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Page Navigation */}
      <div
        role="group"
        aria-label="Page navigation"
        className="inline-flex items-center overflow-hidden rounded-lg border border-[#263449] bg-[#182235]"
      >
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={disabled || currentPage <= 1}
          aria-label="Previous page"
          className="px-2 py-1 text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            commitPageDraft()
          }}
          className="flex items-center gap-1 border-x border-[#263449] px-2 py-0.5 text-xs"
        >
          <input
            type="text"
            inputMode="numeric"
            aria-label="Page number"
            value={pageDraft}
            disabled={disabled || numPages <= 0}
            onFocus={() => setEditingDraft(String(currentPage))}
            onChange={(event) => setEditingDraft(event.target.value)}
            onBlur={commitPageDraft}
            className="w-9 rounded bg-[#0B0F19] px-1 py-0.5 text-center font-mono text-xs text-white outline-none focus:ring-1 focus:ring-[#38BDF8]"
          />
          <span className="font-mono text-slate-400">
            / {numPages > 0 ? numPages : '—'}
          </span>
        </form>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(numPages, currentPage + 1))}
          disabled={disabled || numPages <= 0 || currentPage >= numPages}
          aria-label="Next page"
          className="px-2 py-1 text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Zoom & Fit-to-Width */}
      <div
        role="group"
        aria-label="Zoom controls"
        className="inline-flex items-center overflow-hidden rounded-lg border border-[#263449] bg-[#182235]"
      >
        <button
          type="button"
          onClick={() =>
            onZoomChange(
              Math.max(
                MIN_PDF_ZOOM,
                Math.round((effectiveZoom - PDF_ZOOM_STEP) * 100) / 100,
              ),
            )
          }
          disabled={disabled || effectiveZoom <= MIN_PDF_ZOOM}
          aria-label="Zoom out"
          className="px-2 py-1 text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>

        <span
          data-testid="pdf-zoom-value"
          className="border-x border-[#263449] px-2 py-1 font-mono text-xs text-slate-300"
        >
          {Math.round(effectiveZoom * 100)}%
        </span>

        <button
          type="button"
          onClick={() =>
            onZoomChange(
              Math.min(
                MAX_PDF_ZOOM,
                Math.round((effectiveZoom + PDF_ZOOM_STEP) * 100) / 100,
              ),
            )
          }
          disabled={disabled || effectiveZoom >= MAX_PDF_ZOOM}
          aria-label="Zoom in"
          className="px-2 py-1 text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleFitToWidth}
          disabled={disabled}
          aria-pressed={fitToWidth}
          aria-label="Fit to width"
          className={`inline-flex items-center gap-1 border-l border-[#263449] px-2.5 py-1 text-xs font-medium transition-colors ${
            fitToWidth
              ? 'bg-[#38BDF8] text-[#0B0F19]'
              : 'text-slate-200 hover:bg-[#263449]'
          }`}
        >
          <Maximize2 className="h-3 w-3" />
          <span className="hidden sm:inline">Fit</span>
        </button>
      </div>
    </div>
  )
}
