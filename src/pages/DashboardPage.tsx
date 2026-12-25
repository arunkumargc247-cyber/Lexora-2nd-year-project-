import {
  Archive,
  ArrowRight,
  BookCheck,
  BookOpen,
  Clock,
  Library,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookCover } from '../components/BookCover'
import { useLibrary } from '../hooks/useLibrary'
import { formatFileSize } from '../lib/validation'
import {
  getTotalReadingMinutes,
  loadReadingStats,
} from '../services/statsStorage'
import { getVocabularyCount } from '../services/vocabularyService'

export function DashboardPage() {
  const { books, loading, error } = useLibrary()
  const [wordsLearned, setWordsLearned] = useState<number | null>(null)
  const [totalReadingMinutes, setTotalReadingMinutes] = useState<number | null>(
    null,
  )

  useEffect(() => {
    let active = true
    Promise.all([getVocabularyCount(), loadReadingStats()])
      .then(([count, stats]) => {
        if (active) {
          setWordsLearned(count)
          setTotalReadingMinutes(getTotalReadingMinutes(stats))
        }
      })
      .catch(() => {
        if (active) {
          setWordsLearned(0)
          setTotalReadingMinutes(0)
        }
      })
    return () => {
      active = false
    }
  }, [])

  const continueBook =
    books
      .filter((book) => book.lastOpenedAt !== null)
      .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))[0] ?? null

  const recentBooks = books.slice(0, 4)

  const startedCount = books.filter((book) => book.lastOpenedAt !== null).length
  const completedCount = books.filter((book) => book.progress >= 95).length

  const stats = [
    {
      label: 'Books in Library',
      value: loading ? '—' : String(books.length),
      icon: Library,
    },
    {
      label: 'In Progress',
      value: loading ? '—' : String(startedCount),
      icon: BookOpen,
    },
    {
      label: 'Completed',
      value: loading ? '—' : String(completedCount),
      icon: BookCheck,
    },
    {
      label: 'Words learned',
      value: wordsLearned === null ? '—' : String(wordsLearned),
      icon: Archive,
    },
    {
      label: 'Reading Time',
      value:
        totalReadingMinutes === null ? '—' : `${totalReadingMinutes} min`,
      icon: Clock,
    },
  ]

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Your local reading space, stored privately in your browser.
          </p>
        </div>

        <Link
          to="/library"
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
        >
          Open Library
          <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <section aria-label="Reading statistics">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-[#263449] bg-[#182235] p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {label}
                </span>
                <Icon className="h-4 w-4 text-[#38BDF8]" />
              </div>
              <p className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                {value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Continue Reading */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Continue Reading</h2>

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl border border-[#263449] bg-[#182235]" />
        ) : continueBook ? (
          <div className="flex flex-col gap-5 rounded-xl border border-[#263449] bg-[#182235] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <BookCover
                title={continueBook.title}
                author={continueBook.author}
                format={continueBook.format}
                seed={continueBook.id}
                compact
              />
              <div className="min-w-0 space-y-2">
                <div>
                  <h3 className="truncate text-lg font-semibold text-white">
                    {continueBook.title}
                  </h3>
                  <p className="text-sm text-slate-400">
                    {continueBook.author}
                  </p>
                </div>
                <div className="w-full max-w-xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Progress</span>
                    <span>{continueBook.progress}%</span>
                  </div>
                  <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#0B0F19]">
                    <div
                      className="h-full rounded-full bg-[#38BDF8]"
                      style={{ width: `${continueBook.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <Link
              to={`/read/${continueBook.id}`}
              className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
            >
              Resume Reading
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-[#263449] bg-[#182235]/70 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8]/10 text-[#38BDF8]">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  No active reading session yet
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Open any book from your library to start reading. Your most
                  recently opened book will appear here.
                </p>
              </div>
            </div>

            <Link
              to="/library"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-[#38BDF8] transition-colors hover:border-[#38BDF8]/50 hover:bg-[#0B0F19]/80"
            >
              Browse Library
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </section>

      {/* Recent Books */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Books</h2>
          {books.length > 0 && (
            <Link
              to="/library"
              className="text-sm font-medium text-[#38BDF8] transition-colors hover:text-sky-300"
            >
              View all ({books.length})
            </Link>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-44 animate-pulse rounded-xl border border-[#263449] bg-[#182235]"
              />
            ))}
          </div>
        ) : recentBooks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentBooks.map((book) => (
              <Link
                key={book.id}
                to={`/read/${book.id}`}
                className="group flex flex-col justify-between rounded-xl border border-[#263449] bg-[#182235] p-4 transition-colors hover:border-[#38BDF8]/60"
              >
                <div className="flex items-start gap-3.5">
                  <BookCover
                    title={book.title}
                    author={book.author}
                    format={book.format}
                    seed={book.id}
                    compact
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      {book.isSample && (
                        <span className="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#38BDF8]">
                          Sample
                        </span>
                      )}
                    </div>
                    <h3 className="line-clamp-2 text-sm font-semibold text-white transition-colors group-hover:text-[#38BDF8]">
                      {book.title}
                    </h3>
                    <p className="truncate text-xs text-slate-400">
                      {book.author}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatFileSize(book.fileSize)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#263449] bg-[#182235]/70 p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-500" />
            <h3 className="mt-3 text-base font-semibold text-white">
              Your library is empty
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Add a PDF, EPUB, or TXT file in your Library to get started.
            </p>
            <Link
              to="/library"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
            >
              Upload a Book
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
