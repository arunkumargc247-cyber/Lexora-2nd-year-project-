import { BookOpen, X } from 'lucide-react'
import { useEffect } from 'react'
import type { TocItem } from '../types/book'

interface EpubTocDrawerProps {
  open: boolean
  items: TocItem[]
  activeHref: string | null
  onSelectChapter: (href: string) => void
  onClose: () => void
}

function TocBranch({
  items,
  activeHref,
  depth,
  onSelectChapter,
}: {
  items: TocItem[]
  activeHref: string | null
  depth: number
  onSelectChapter: (href: string) => void
}) {
  return (
    <ul className={depth > 0 ? 'mt-1 space-y-1 border-l border-[#263449] pl-3' : 'space-y-1'}>
      {items.map((item) => {
        const isActive = activeHref !== null && item.href === activeHref
        return (
          <li key={`${item.id}-${item.href}`}>
            <button
              type="button"
              onClick={() => onSelectChapter(item.href)}
              aria-current={isActive ? 'location' : undefined}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                isActive
                  ? 'border border-[#38BDF8]/40 bg-[#38BDF8]/15 font-semibold text-[#38BDF8]'
                  : 'border border-transparent text-slate-300 hover:bg-[#0B0F19]/60 hover:text-white'
              }`}
            >
              <span className="line-clamp-2">{item.label}</span>
            </button>

            {item.subitems && item.subitems.length > 0 && (
              <TocBranch
                items={item.subitems}
                activeHref={activeHref}
                depth={depth + 1}
                onSelectChapter={onSelectChapter}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function EpubTocDrawer({
  open,
  items,
  activeHref,
  onSelectChapter,
  onClose,
}: EpubTocDrawerProps) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-40 flex bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Table of contents"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-80 max-w-[85vw] flex-col border-r border-[#263449] bg-[#182235] text-slate-100 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#263449] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Table of Contents
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close table of contents"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-[#263449] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 font-sans">
          {items.length > 0 ? (
            <TocBranch
              items={items}
              activeHref={activeHref}
              depth={0}
              onSelectChapter={onSelectChapter}
            />
          ) : (
            <p className="py-6 text-center text-sm text-slate-400">
              No table of contents available for this EPUB.
            </p>
          )}
        </div>
      </aside>
    </div>
  )
}
