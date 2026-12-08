import { AlertTriangle, ArrowLeft, BookOpen } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ReaderShell } from '../components/ReaderShell'
import { TxtReader } from '../components/TxtReader'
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
} from '../lib/storage'
import type { BookMetadata } from '../types/book'

interface LoadedBookState {
  meta: BookMetadata
  text: string | null
  initialScrollRatio: number
}

export function ReaderPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [prefs, setPrefs] = useState<ReaderPreferences>(() =>
    loadReaderPreferences(),
  )
  const [loaded, setLoaded] = useState<LoadedBookState | null>(null)
  const [progress, setProgress] = useState(0)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(
    id ? null : 'No book ID was provided.',
  )

  const pendingSaveRef = useRef<{
    id: string
    progress: number
    ratio: number
  } | null>(null)
  const saveTimerRef = useRef<number | null>(null)

  const flushProgressSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const pending = pendingSaveRef.current
    if (pending) {
      pendingSaveRef.current = null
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

        setLoaded({
          meta: updatedMeta,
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
    const handlePageHide = () => flushProgressSave()
    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('beforeunload', handlePageHide)

    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('beforeunload', handlePageHide)
      flushProgressSave()
    }
  }, [flushProgressSave])

  const handleChangePrefs = (next: ReaderPreferences) => {
    setPrefs(next)
    saveReaderPreferences(next)
  }

  const handleProgressChange = useCallback(
    (nextProgress: number, scrollRatio: number) => {
      setProgress(nextProgress)
      if (!id) return

      pendingSaveRef.current = {
        id,
        progress: nextProgress,
        ratio: scrollRatio,
      }

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null
        const pending = pendingSaveRef.current
        if (pending) {
          pendingSaveRef.current = null
          void updateBookProgress(pending.id, pending.progress, pending.ratio)
        }
      }, 80)
    },
    [id],
  )

  const handleBack = () => {
    flushProgressSave()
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

  return (
    <ReaderShell
      title={loaded.meta.title}
      author={loaded.meta.author}
      progress={progress}
      prefs={prefs}
      onChangePrefs={handleChangePrefs}
      onBack={handleBack}
    >
      {loaded.meta.format === 'txt' && loaded.text !== null ? (
        <TxtReader
          content={loaded.text}
          fontSize={prefs.fontSize}
          lineHeight={prefs.lineHeight}
          theme={prefs.theme}
          initialScrollRatio={loaded.initialScrollRatio}
          onProgressChange={handleProgressChange}
        />
      ) : (
        <div className="mx-auto max-w-xl px-6 py-16 text-center font-sans">
          <h2 className="text-lg font-semibold">
            {loaded.meta.format.toUpperCase()} reader coming soon
          </h2>
          <p className="mt-2 text-sm opacity-75">
            Currently the shared reader supports TXT books. PDF and EPUB
            support will be added in upcoming phases.
          </p>
        </div>
      )}
    </ReaderShell>
  )
}
