import { AlertTriangle, ArrowLeft, BookOpen } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EpubControls } from '../components/EpubControls'
import { EpubReader, type EpubReaderHandle } from '../components/EpubReader'
import { PdfControls } from '../components/PdfControls'
import { PdfReader } from '../components/PdfReader'
import { ReaderShell } from '../components/ReaderShell'
import { TxtReader } from '../components/TxtReader'
import { WordLookupPopover } from '../components/WordLookupPopover'
import { useReadingActivity } from '../hooks/useReadingActivity'
import { useWordSelection } from '../hooks/useWordSelection'
import { loadTargetLanguage, saveTargetLanguage } from '../lib/languages'
import {
  loadReaderPreferences,
  saveReaderPreferences,
  type ReaderPreferences,
} from '../lib/readerPrefs'
import {
  ensureSampleBookSeeded,
  getBookFile,
  getBookMetadata,
  markBookOpened,
  updateBookProgress,
  updateEpubProgress,
  updatePdfProgress,
} from '../lib/storage'
import type { BookMetadata } from '../types/book'

interface LoadedBookState {
  meta: BookMetadata
  fileBlob: Blob
  text: string | null
  initialScrollRatio: number
}

export function ReaderPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const readingAreaRef = useRef<HTMLElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  const [prefs, setPrefs] = useState<ReaderPreferences>(() =>
    loadReaderPreferences(),
  )
  const [targetLanguage, setTargetLanguage] = useState<string>(() =>
    loadTargetLanguage(),
  )
  const [loaded, setLoaded] = useState<LoadedBookState | null>(null)
  const [progress, setProgress] = useState(0)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(
    id ? null : 'No book ID was provided.',
  )

  const { selection, clearSelection, selectFromExternalRange } =
    useWordSelection({
      containerRef: readingAreaRef,
      popoverRef,
      enabled: Boolean(loaded),
    })

  const { markActivity } = useReadingActivity(Boolean(loaded))

  // PDF reader state
  const [pdfPage, setPdfPage] = useState(1)
  const [pdfNumPages, setPdfNumPages] = useState(0)
  const [pdfZoom, setPdfZoom] = useState(1)
  const [effectivePdfZoom, setEffectivePdfZoom] = useState(1)
  const [pdfFitToWidth, setPdfFitToWidth] = useState(true)
  const [pdfDocError, setPdfDocError] = useState(false)

  // EPUB reader state
  const epubReaderRef = useRef<EpubReaderHandle>(null)
  const [epubReady, setEpubReady] = useState(false)
  const [epubChapter, setEpubChapter] = useState('')
  const [epubTocOpen, setEpubTocOpen] = useState(false)

  const pendingTxtSaveRef = useRef<{
    id: string
    progress: number
    ratio: number
  } | null>(null)
  const saveTimerRef = useRef<number | null>(null)

  const flushTxtProgressSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const pending = pendingTxtSaveRef.current
    if (pending) {
      pendingTxtSaveRef.current = null
      void updateBookProgress(pending.id, pending.progress, pending.ratio)
    }
  }, [])

  useEffect(() => {
    if (!id) return

    let active = true

    ;(async () => {
      try {
        await ensureSampleBookSeeded()
        const meta = await getBookMetadata(id)
        if (!active) return

        if (!meta) {
          setError('Book not found. It may have been removed from your library.')
          return
        }

        const fileBlob = await getBookFile(id)
        if (!active) return

        if (!fileBlob) {
          setError('The book file could not be loaded from IndexedDB.')
          return
        }

        const updatedMeta = (await markBookOpened(id)) ?? meta
        if (!active) return

        let text: string | null = null
        if (updatedMeta.format === 'txt') {
          text = await fileBlob.text()
          if (!active) return
        }

        const initialRatio =
          typeof updatedMeta.scrollRatio === 'number'
            ? updatedMeta.scrollRatio
            : updatedMeta.progress / 100

        if (updatedMeta.format === 'pdf') {
          const restoredPage = Math.max(1, updatedMeta.pdfPage ?? 1)
          const restoredZoom =
            typeof updatedMeta.pdfZoom === 'number' && updatedMeta.pdfZoom > 0
              ? updatedMeta.pdfZoom
              : 1
          const restoredFit = updatedMeta.pdfFitToWidth ?? true

          setPdfPage(restoredPage)
          setPdfZoom(restoredZoom)
          setEffectivePdfZoom(restoredZoom)
          setPdfFitToWidth(restoredFit)
          setPdfNumPages(0)
          setPdfDocError(false)
        } else if (updatedMeta.format === 'epub') {
          setEpubReady(false)
          setEpubChapter('')
          setEpubTocOpen(false)
        }

        setLoaded({
          meta: updatedMeta,
          fileBlob,
          text,
          initialScrollRatio: initialRatio,
        })
        setProgress(updatedMeta.progress)
        setError(null)
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? `Failed to open book: ${err.message}`
              : 'An unexpected error occurred while loading this book.',
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    const handlePageHide = () => flushTxtProgressSave()
    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('beforeunload', handlePageHide)

    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('beforeunload', handlePageHide)
      flushTxtProgressSave()
    }
  }, [flushTxtProgressSave])

  const handleChangePrefs = (next: ReaderPreferences) => {
    setPrefs(next)
    saveReaderPreferences(next)
  }

  const handleChangeTargetLanguage = (code: string) => {
    setTargetLanguage(code)
    saveTargetLanguage(code)
  }

  const handleTxtProgressChange = useCallback(
    (nextProgress: number, scrollRatio: number) => {
      setProgress(nextProgress)
      if (!id) return

      pendingTxtSaveRef.current = {
        id,
        progress: nextProgress,
        ratio: scrollRatio,
      }

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null
        const pending = pendingTxtSaveRef.current
        if (pending) {
          pendingTxtSaveRef.current = null
          void updateBookProgress(pending.id, pending.progress, pending.ratio)
        }
      }, 80)
    },
    [id],
  )

  const persistPdfState = useCallback(
    (nextPage: number, totalPages: number, nextZoom: number, nextFit: boolean) => {
      if (!id || totalPages <= 0) return
      const nextProgress = Math.min(
        100,
        Math.max(0, Math.round((nextPage / totalPages) * 100)),
      )
      setProgress(nextProgress)
      void updatePdfProgress(id, nextPage, totalPages, nextZoom, nextFit)
    },
    [id],
  )

  const handlePdfReady = useCallback(
    (totalPages: number) => {
      const clamped = Math.max(1, Math.min(totalPages, pdfPage))
      setPdfNumPages(totalPages)
      setPdfPage(clamped)
      persistPdfState(clamped, totalPages, pdfZoom, pdfFitToWidth)
    },
    [pdfFitToWidth, pdfPage, pdfZoom, persistPdfState],
  )

  const handlePdfPageChange = (nextPage: number) => {
    if (pdfNumPages <= 0) return
    markActivity()
    clearSelection()
    const clamped = Math.max(1, Math.min(pdfNumPages, nextPage))
    setPdfPage(clamped)
    persistPdfState(clamped, pdfNumPages, effectivePdfZoom, pdfFitToWidth)
  }

  const handlePdfZoomChange = (nextZoom: number) => {
    markActivity()
    clearSelection()
    setPdfFitToWidth(false)
    setPdfZoom(nextZoom)
    setEffectivePdfZoom(nextZoom)
    persistPdfState(pdfPage, pdfNumPages, nextZoom, false)
  }

  const handleToggleFitToWidth = () => {
    markActivity()
    clearSelection()
    const nextFit = !pdfFitToWidth
    setPdfFitToWidth(nextFit)
    if (!nextFit) {
      setPdfZoom(effectivePdfZoom)
    }
    persistPdfState(pdfPage, pdfNumPages, effectivePdfZoom, nextFit)
  }

  const handleEpubLocationChange = useCallback(
    (cfi: string, nextProgress: number) => {
      markActivity()
      setProgress(nextProgress)
      if (!id) return
      void updateEpubProgress(id, cfi, nextProgress)
    },
    [id, markActivity],
  )

  const handleBack = () => {
    clearSelection()
    flushTxtProgressSave()
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/library')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F19] p-6 text-slate-300">
        <div className="flex items-center gap-3 rounded-xl border border-[#263449] bg-[#182235] px-6 py-4">
          <BookOpen className="h-5 w-5 animate-pulse text-[#38BDF8]" />
          <span className="text-sm font-medium">Loading book...</span>
        </div>
      </div>
    )
  }

  if (error || !loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F19] p-6 text-slate-100">
        <div className="w-full max-w-md rounded-xl border border-[#263449] bg-[#182235] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold text-white">
              Unable to load book
            </h1>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {error ?? 'This book could not be opened.'}
          </p>

          <Link
            to="/library"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Library
          </Link>
        </div>
      </div>
    )
  }

  const isTxt = loaded.meta.format === 'txt'
  const isPdf = loaded.meta.format === 'pdf'
  const isEpub = loaded.meta.format === 'epub'

  return (
    <>
      <ReaderShell
        title={loaded.meta.title}
        author={loaded.meta.author}
        progress={progress}
        prefs={prefs}
        onChangePrefs={handleChangePrefs}
        targetLanguage={targetLanguage}
        onChangeTargetLanguage={handleChangeTargetLanguage}
        onBack={handleBack}
        showFontSizeControls={isTxt || isEpub}
        showLineHeightControls={isTxt}
        readingAreaRef={readingAreaRef}
        readerControls={
          isPdf ? (
            <PdfControls
              currentPage={pdfPage}
              numPages={pdfNumPages}
              effectiveZoom={effectivePdfZoom}
              fitToWidth={pdfFitToWidth}
              disabled={pdfDocError || pdfNumPages <= 0}
              onPageChange={handlePdfPageChange}
              onZoomChange={handlePdfZoomChange}
              onToggleFitToWidth={handleToggleFitToWidth}
            />
          ) : isEpub ? (
            <EpubControls
              chapterTitle={epubChapter}
              tocOpen={epubTocOpen}
              disabled={!epubReady}
              onToggleToc={() => {
                clearSelection()
                setEpubTocOpen((open) => !open)
              }}
              onPrevPage={() => epubReaderRef.current?.prev()}
              onNextPage={() => epubReaderRef.current?.next()}
            />
          ) : undefined
        }
      >
        {isTxt && loaded.text !== null ? (
          <TxtReader
            content={loaded.text}
            fontSize={prefs.fontSize}
            lineHeight={prefs.lineHeight}
            theme={prefs.theme}
            initialScrollRatio={loaded.initialScrollRatio}
            onProgressChange={handleTxtProgressChange}
          />
        ) : isPdf ? (
          <PdfReader
            key={loaded.meta.id}
            fileBlob={loaded.fileBlob}
            currentPage={pdfPage}
            zoom={pdfZoom}
            fitToWidth={pdfFitToWidth}
            theme={prefs.theme}
            onDocumentReady={handlePdfReady}
            onEffectiveZoomChange={setEffectivePdfZoom}
            onDocumentError={setPdfDocError}
          />
        ) : isEpub ? (
          <EpubReader
            key={loaded.meta.id}
            ref={epubReaderRef}
            bookId={loaded.meta.id}
            fileBlob={loaded.fileBlob}
            initialCfi={loaded.meta.epubCfi}
            theme={prefs.theme}
            fontSize={prefs.fontSize}
            tocOpen={epubTocOpen}
            onCloseToc={() => setEpubTocOpen(false)}
            onChapterChange={setEpubChapter}
            onLocationChange={handleEpubLocationChange}
            onReadyChange={setEpubReady}
            onWordSelect={selectFromExternalRange}
            onClearSelection={clearSelection}
            onActivity={markActivity}
          />
        ) : (
          <div className="mx-auto max-w-xl px-6 py-16 text-center font-sans">
            <h2 className="text-lg font-semibold">Unsupported format</h2>
          </div>
        )}
      </ReaderShell>

      <WordLookupPopover
        ref={popoverRef}
        selection={selection}
        bookId={loaded.meta.id}
        bookTitle={loaded.meta.title}
        locationLabel={
          isPdf
            ? `Page ${pdfPage}`
            : isEpub
              ? epubChapter || 'EPUB'
              : `${progress}%`
        }
        targetLanguage={targetLanguage}
        onChangeTargetLanguage={handleChangeTargetLanguage}
        onClose={clearSelection}
      />
    </>
  )
}
