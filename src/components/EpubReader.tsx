import { AlertTriangle, Loader2 } from 'lucide-react'
import ePub from 'epubjs'
import type Book from 'epubjs/types/book'
import type Contents from 'epubjs/types/contents'
import type { NavItem } from 'epubjs/types/navigation'
import type Rendition from 'epubjs/types/rendition'
import type { Location } from 'epubjs/types/rendition'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import type { ReaderTheme } from '../lib/readerPrefs'
import { getEpubLocations, saveEpubLocations } from '../lib/storage'
import type { TocItem } from '../types/book'
import { EpubTocDrawer } from './EpubTocDrawer'

export interface EpubReaderHandle {
  prev: () => void
  next: () => void
}

interface EpubReaderProps {
  bookId: string
  fileBlob: Blob
  initialCfi?: string
  theme: ReaderTheme
  fontSize: number
  tocOpen: boolean
  onCloseToc: () => void
  onChapterChange: (chapterLabel: string) => void
  onLocationChange: (cfi: string, progress: number) => void
  onReadyChange: (ready: boolean) => void
  onWordSelect?: (
    range: Range,
    boundaryRoot: HTMLElement,
    iframeElement?: HTMLElement | null,
  ) => void
  onClearSelection?: () => void
  onActivity?: () => void
}

const FONT_OBFUSCATION_URIS = new Set([
  'http://www.idpf.org/2008/embedding',
  'http://ns.adobe.com/pdf/enc#rc4',
])

const EPUB_THEME_RULES = {
  dark: {
    'body.dark': {
      'background-color': '#0B0F19 !important',
      color: '#E2E8F0 !important',
    },
    'body.dark p, body.dark div, body.dark span, body.dark li, body.dark blockquote, body.dark dt, body.dark dd': {
      color: '#E2E8F0 !important',
      'background-color': 'transparent !important',
    },
    'body.dark h1, body.dark h2, body.dark h3, body.dark h4, body.dark h5, body.dark h6': {
      color: '#F8FAFC !important',
    },
    'body.dark a': {
      color: '#38BDF8 !important',
    },
  },
  sepia: {
    'body.sepia': {
      'background-color': '#F4ECD8 !important',
      color: '#3E2723 !important',
    },
    'body.sepia p, body.sepia div, body.sepia span, body.sepia li, body.sepia blockquote, body.sepia dt, body.sepia dd': {
      color: '#3E2723 !important',
      'background-color': 'transparent !important',
    },
    'body.sepia h1, body.sepia h2, body.sepia h3, body.sepia h4, body.sepia h5, body.sepia h6': {
      color: '#2D1B17 !important',
    },
    'body.sepia a': {
      color: '#7C4D25 !important',
    },
  },
  light: {
    'body.light': {
      'background-color': '#FFFFFF !important',
      color: '#0F172A !important',
    },
    'body.light p, body.light div, body.light span, body.light li, body.light blockquote, body.light dt, body.light dd': {
      color: '#0F172A !important',
      'background-color': 'transparent !important',
    },
    'body.light h1, body.light h2, body.light h3, body.light h4, body.light h5, body.light h6': {
      color: '#020617 !important',
    },
    'body.light a': {
      color: '#0284C7 !important',
    },
  },
}

function normalizeHref(href: string): string {
  return href.split('#')[0].replace(/^\.\//, '').replace(/^\//, '').toLowerCase()
}

function mapTocItems(navItems: NavItem[]): TocItem[] {
  return navItems.map((item) => ({
    id: item.id || item.href,
    href: item.href,
    label: item.label?.trim() || 'Untitled Chapter',
    subitems: item.subitems?.length ? mapTocItems(item.subitems) : undefined,
  }))
}

function flattenToc(items: TocItem[]): TocItem[] {
  const flat: TocItem[] = []
  for (const item of items) {
    flat.push(item)
    if (item.subitems?.length) {
      flat.push(...flattenToc(item.subitems))
    }
  }
  return flat
}

function findMatchingTocItem(
  tocItems: TocItem[],
  currentHref: string,
): TocItem | null {
  if (!currentHref) return null
  const targetNorm = normalizeHref(currentHref)
  const flat = flattenToc(tocItems)

  const exact = flat.find((item) => normalizeHref(item.href) === targetNorm)
  if (exact) return exact

  const suffix = flat.find((item) => {
    const itemNorm = normalizeHref(item.href)
    return (
      targetNorm.endsWith(`/${itemNorm}`) ||
      itemNorm.endsWith(`/${targetNorm}`)
    )
  })
  return suffix ?? null
}

function hasDrmProtection(encryptionXml: string): boolean {
  try {
    const doc = new DOMParser().parseFromString(encryptionXml, 'application/xml')
    const methods = Array.from(doc.getElementsByTagName('EncryptionMethod'))
    if (methods.length === 0) {
      return encryptionXml.includes('EncryptedData')
    }
    return methods.some((node) => {
      const alg = node.getAttribute('Algorithm') ?? ''
      return alg.length > 0 && !FONT_OBFUSCATION_URIS.has(alg)
    })
  } catch {
    return encryptionXml.includes('EncryptedData')
  }
}

export const EpubReader = forwardRef<EpubReaderHandle, EpubReaderProps>(
  function EpubReader(
    {
      bookId,
      fileBlob,
      initialCfi,
      theme,
      fontSize,
      tocOpen,
      onCloseToc,
      onChapterChange,
      onLocationChange,
      onReadyChange,
      onWordSelect,
      onClearSelection,
      onActivity,
    },
    ref,
  ) {
    const viewerHostRef = useRef<HTMLDivElement>(null)
    const bookRef = useRef<Book | null>(null)
    const renditionRef = useRef<Rendition | null>(null)
    const tocRef = useRef<TocItem[]>([])
    const touchStartRef = useRef<{ x: number; y: number } | null>(null)

    const themeRef = useRef(theme)
    const fontSizeRef = useRef(fontSize)
    const initialCfiRef = useRef(initialCfi)
    const onChapterChangeRef = useRef(onChapterChange)
    const onLocationChangeRef = useRef(onLocationChange)
    const onReadyChangeRef = useRef(onReadyChange)
    const onWordSelectRef = useRef(onWordSelect)
    const onClearSelectionRef = useRef(onClearSelection)
    const onActivityRef = useRef(onActivity)

    useEffect(() => {
      themeRef.current = theme
      fontSizeRef.current = fontSize
      initialCfiRef.current = initialCfi
      onChapterChangeRef.current = onChapterChange
      onLocationChangeRef.current = onLocationChange
      onReadyChangeRef.current = onReadyChange
      onWordSelectRef.current = onWordSelect
      onClearSelectionRef.current = onClearSelection
      onActivityRef.current = onActivity
    }, [
      theme,
      fontSize,
      initialCfi,
      onChapterChange,
      onLocationChange,
      onReadyChange,
      onWordSelect,
      onClearSelection,
      onActivity,
    ])

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [tocItems, setTocItems] = useState<TocItem[]>([])
    const [activeTocHref, setActiveTocHref] = useState<string | null>(null)

    const goPrev = () => {
      onClearSelectionRef.current?.()
      void renditionRef.current?.prev()
    }

    const goNext = () => {
      onClearSelectionRef.current?.()
      void renditionRef.current?.next()
    }

    useImperativeHandle(ref, () => ({
      prev: goPrev,
      next: goNext,
    }))

    // Initialize EPUB book, rendition, locations cache, and listeners
    useEffect(() => {
      let cancelled = false
      let bookInstance: Book | null = null
      let renditionInstance: Rendition | null = null
      let resizeObserver: ResizeObserver | null = null

      const handleKeyDown = (event: KeyboardEvent) => {
        onActivityRef.current?.()
        const target = event.target as HTMLElement | null
        const tag = target?.tagName?.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || tag === 'select') {
          return
        }
        if (event.key === 'Escape') {
          onClearSelectionRef.current?.()
          return
        }
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          onClearSelectionRef.current?.()
          void renditionInstance?.prev()
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          onClearSelectionRef.current?.()
          void renditionInstance?.next()
        }
      }

      const handleTouchStart = (event: TouchEvent) => {
        onActivityRef.current?.()
        if (event.touches.length !== 1) return
        touchStartRef.current = {
          x: event.touches[0].clientX,
          y: event.touches[0].clientY,
        }
      }

      const handleTouchEnd = (event: TouchEvent) => {
        const start = touchStartRef.current
        touchStartRef.current = null
        if (!start || event.changedTouches.length !== 1) return

        const deltaX = event.changedTouches[0].clientX - start.x
        const deltaY = event.changedTouches[0].clientY - start.y
        if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
          if (deltaX < 0) {
            void renditionInstance?.next()
          } else {
            void renditionInstance?.prev()
          }
        }
      }

      const handleIframeClick = (
        _event: MouseEvent,
        contents?: Contents,
      ) => {
        onActivityRef.current?.()
        window.setTimeout(() => {
          const sel = contents?.window?.getSelection()
          if (!sel || sel.isCollapsed) {
            onClearSelectionRef.current?.()
          }
        }, 16)
      }

      const handleSelected = (cfiRange: string, contents: Contents) => {
        onActivityRef.current?.()
        const iframeEl =
          (contents.window?.frameElement as HTMLElement | null) ??
          viewerHostRef.current?.querySelector('iframe') ??
          null
        const boundaryRoot = contents.document?.body
        if (!boundaryRoot) return

        const sel = contents.window?.getSelection()
        if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
          onWordSelectRef.current?.(sel.getRangeAt(0), boundaryRoot, iframeEl)
          return
        }

        if (bookInstance) {
          void Promise.resolve(bookInstance.getRange(cfiRange))
            .then((range) => {
              if (range && !cancelled) {
                onWordSelectRef.current?.(range, boundaryRoot, iframeEl)
              }
            })
            .catch(() => {})
        }
      }

      const computeProgress = (location: Location): number => {
        if (!bookInstance) return 0
        const cfi = location.start?.cfi
        if (location.atEnd) return 100
        if (bookInstance.locations.length() > 0 && cfi) {
          const pct = bookInstance.locations.percentageFromCfi(cfi)
          if (Number.isFinite(pct)) {
            return Math.min(100, Math.max(0, Math.round(pct * 100)))
          }
        }
        if (typeof location.start?.percentage === 'number') {
          return Math.min(
            100,
            Math.max(0, Math.round(location.start.percentage * 100)),
          )
        }
        return 0
      }

      const handleRelocated = (location: Location) => {
        const cfi = location.start?.cfi
        const href = location.start?.href ?? ''
        const match = findMatchingTocItem(tocRef.current, href)
        if (match) {
          setActiveTocHref(match.href)
          onChapterChangeRef.current(match.label)
        }
        if (cfi) {
          const pct = computeProgress(location)
          onLocationChangeRef.current(cfi, pct)
        }
      }

      ;(async () => {
        try {
          const buffer = await fileBlob.arrayBuffer()
          if (cancelled) return

          onReadyChangeRef.current(false)

          const book = ePub(buffer)
          bookInstance = book
          bookRef.current = book

          await book.ready
          if (cancelled) {
            book.destroy()
            return
          }

          // Inspect archive for DRM files (rights.xml or encrypted content in encryption.xml)
          const archiveZip = (
            book.archive as unknown as {
              zip?: {
                files?: Record<
                  string,
                  { async?: (type: 'string') => Promise<string> }
                >
              }
            }
          )?.zip

          if (archiveZip?.files) {
            const fileKeys = Object.keys(archiveZip.files)
            const hasRightsXml = fileKeys.some(
              (key) => key.toLowerCase() === 'meta-inf/rights.xml',
            )
            if (hasRightsXml) {
              throw new Error('DRM_PROTECTED')
            }
            const encKey = fileKeys.find(
              (key) => key.toLowerCase() === 'meta-inf/encryption.xml',
            )
            if (encKey && archiveZip.files[encKey]?.async) {
              const encXml = await archiveZip.files[encKey].async('string')
              if (cancelled) {
                book.destroy()
                return
              }
              if (hasDrmProtection(encXml)) {
                throw new Error('DRM_PROTECTED')
              }
            }
          }

          const spineItems = (
            book.spine as unknown as { spineItems?: unknown[] }
          )?.spineItems
          if (!spineItems || spineItems.length === 0) {
            throw new Error('CORRUPTED_EPUB')
          }

          const navigation = await book.loaded.navigation
          if (cancelled) {
            book.destroy()
            return
          }

          const mappedToc = mapTocItems(navigation?.toc ?? [])
          tocRef.current = mappedToc
          setTocItems(mappedToc)

          const hostEl = viewerHostRef.current
          if (!hostEl) return

          const rendition = book.renderTo(hostEl, {
            width: hostEl.clientWidth || '100%',
            height: hostEl.clientHeight || 540,
            flow: 'paginated',
            spread: 'none',
          })
          renditionInstance = rendition
          renditionRef.current = rendition

          rendition.themes.register(EPUB_THEME_RULES)
          rendition.themes.select(themeRef.current)
          rendition.themes.font('Georgia, Cambria, "Times New Roman", serif')
          rendition.themes.fontSize(`${fontSizeRef.current}px`)
          rendition.themes.override('font-size', `${fontSizeRef.current}px`, true)

          rendition.on('relocated', handleRelocated)
          rendition.on('selected', handleSelected)
          rendition.on('click', handleIframeClick)
          rendition.on('keydown', handleKeyDown)
          rendition.on('touchstart', handleTouchStart)
          rendition.on('touchend', handleTouchEnd)
          window.addEventListener('keydown', handleKeyDown)

          resizeObserver = new ResizeObserver((entries) => {
            const entry = entries[0]
            if (!entry || !renditionInstance) return
            const { width, height } = entry.contentRect
            if (width > 0 && height > 0) {
              renditionInstance.resize(Math.floor(width), Math.floor(height))
            }
          })
          resizeObserver.observe(hostEl)

          try {
            await rendition.display(initialCfiRef.current || undefined)
          } catch {
            if (!cancelled) {
              await rendition.display()
            }
          }
          if (cancelled) return

          setLoading(false)
          onReadyChangeRef.current(true)

          // Load or generate & cache locations for accurate percentage tracking
          const cachedLocations = await getEpubLocations(bookId)
          if (cancelled) return

          if (cachedLocations) {
            book.locations.load(cachedLocations)
          } else {
            await book.locations.generate(1200)
            if (cancelled) return
            await saveEpubLocations(bookId, book.locations.save())
          }

          const currentLoc = rendition.location
          if (currentLoc) {
            handleRelocated(currentLoc)
          }
        } catch (err) {
          if (cancelled) return
          const code = err instanceof Error ? err.message : ''
          if (code === 'DRM_PROTECTED') {
            setError(
              'This EPUB file is DRM-protected and cannot be opened in LEXORA.',
            )
          } else {
            setError(
              'This EPUB file appears to be corrupted or is not a valid EPUB archive.',
            )
          }
          setLoading(false)
          onReadyChangeRef.current(false)
        }
      })()

      return () => {
        cancelled = true
        window.removeEventListener('keydown', handleKeyDown)
        resizeObserver?.disconnect()

        if (renditionInstance) {
          renditionInstance.off('relocated', handleRelocated)
          renditionInstance.off('selected', handleSelected)
          renditionInstance.off('click', handleIframeClick)
          renditionInstance.off('keydown', handleKeyDown)
          renditionInstance.off('touchstart', handleTouchStart)
          renditionInstance.off('touchend', handleTouchEnd)
          renditionInstance.destroy()
        }
        renditionRef.current = null

        if (bookInstance) {
          bookInstance.destroy()
        }
        bookRef.current = null
      }
    }, [bookId, fileBlob])

    // Sync theme and font size dynamically into rendition iframe
    useEffect(() => {
      const rendition = renditionRef.current
      if (!rendition) return
      rendition.themes.select(theme)
      rendition.themes.fontSize(`${fontSize}px`)
      rendition.themes.override('font-size', `${fontSize}px`, true)
    }, [theme, fontSize])

    const handleSelectChapter = (href: string) => {
      onClearSelectionRef.current?.()
      onCloseToc()
      void renditionRef.current?.display(href)
    }

    const handleOuterTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
      if (event.touches.length !== 1) return
      touchStartRef.current = {
        x: event.touches[0].clientX,
        y: event.touches[0].clientY,
      }
    }

    const handleOuterTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current
      touchStartRef.current = null
      if (!start || event.changedTouches.length !== 1) return
      const deltaX = event.changedTouches[0].clientX - start.x
      const deltaY = event.changedTouches[0].clientY - start.y
      if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        if (deltaX < 0) {
          goNext()
        } else {
          goPrev()
        }
      }
    }

    if (error) {
      return (
        <div className="mx-auto max-w-lg px-4 py-16 font-sans">
          <div className="rounded-xl border border-[#263449] bg-[#182235] p-6 text-slate-100 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-white">
                Cannot display EPUB
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {error}
            </p>
          </div>
        </div>
      )
    }

    return (
      <div
        className="relative flex flex-1 flex-col px-2 py-3 sm:px-6 sm:py-5"
        onTouchStart={handleOuterTouchStart}
        onTouchEnd={handleOuterTouchEnd}
      >
        <div
          ref={viewerHostRef}
          data-testid="epub-viewer"
          className="mx-auto w-full max-w-4xl flex-1 overflow-hidden"
          style={{ minHeight: 'calc(100vh - 108px)' }}
        />

        {loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 font-sans">
            <div className="flex items-center gap-3 rounded-xl border border-[#263449] bg-[#182235] px-5 py-4 text-sm text-slate-200 shadow-lg">
              <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
              <span>Loading EPUB book...</span>
            </div>
          </div>
        )}

        <EpubTocDrawer
          open={tocOpen}
          items={tocItems}
          activeHref={activeTocHref}
          onSelectChapter={handleSelectChapter}
          onClose={onCloseToc}
        />
      </div>
    )
  },
)
