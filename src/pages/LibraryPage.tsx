import {
  AlertCircle,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  FilePlus2,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookCover } from '../components/BookCover'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useLibrary } from '../hooks/useLibrary'
import { formatFileSize } from '../lib/validation'
import type { BookMetadata, UploadBatchResult } from '../types/book'

type SortOption = 'recent' | 'title'

export function LibraryPage() {
  const { books, loading, error, importFiles, removeBook, restoreSample } =
    useLibrary()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('recent')
  const [feedback, setFeedback] = useState<UploadBatchResult | null>(null)
  const [bookToDelete, setBookToDelete] = useState<BookMetadata | null>(null)

  const handleFiles = async (fileList: FileList | File[]) => {
    if (fileList.length === 0) return
    setIsImporting(true)
    try {
      const result = await importFiles(fileList)
      setFeedback(result)
    } finally {
      setIsImporting(false)
    }
  }

  const handleFileInputChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (event.target.files) {
      void handleFiles(event.target.files)
      event.target.value = ''
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    if (event.dataTransfer.files?.length) {
      void handleFiles(event.dataTransfer.files)
    }
  }

  const filteredAndSortedBooks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const filtered = query
      ? books.filter(
          (book) =>
            book.title.toLowerCase().includes(query) ||
            book.author.toLowerCase().includes(query) ||
            book.format.toLowerCase().includes(query),
        )
      : books

    return [...filtered].sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title)
      }
      return b.addedAt - a.addedAt
    })
  }, [books, searchQuery, sortBy])

  const confirmDelete = async () => {
    if (!bookToDelete) return
    const targetId = bookToDelete.id
    setBookToDelete(null)
    await removeBook(targetId)
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Library
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Import PDF, EPUB, or TXT books. Files are stored locally in your
            browser via IndexedDB.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300 disabled:opacity-60"
        >
          <FilePlus2 className="h-4 w-4" />
          {isImporting ? 'Importing...' : 'Add Books'}
        </button>
      </header>

      {/* Hidden File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Upload books"
      />

      {/* Drag & Drop Upload Zone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            fileInputRef.current?.click()
          }
        }}
        onDragEnter={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setIsDragging(true)
        }}
        onDragOver={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setIsDragging(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setIsDragging(false)
        }}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
          isDragging
            ? 'border-[#38BDF8] bg-[#38BDF8]/10'
            : 'border-[#263449] bg-[#182235]/60 hover:border-[#38BDF8]/60 hover:bg-[#182235]'
        }`}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
          <Upload className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-white">
          Drag & drop books here, or{' '}
          <span className="text-[#38BDF8]">browse files</span>
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Supports PDF, EPUB, and TXT • Up to 50 MB per file • Duplicates
          detected automatically
        </p>
      </div>

      {/* Upload Feedback Banner */}
      {feedback && (
        <div className="space-y-2 rounded-xl border border-[#263449] bg-[#182235] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 text-sm">
              {feedback.added.length > 0 && (
                <div className="flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Added {feedback.added.length}{' '}
                    {feedback.added.length === 1 ? 'book' : 'books'} to your
                    library.
                  </span>
                </div>
              )}

              {feedback.issues.map((issue, idx) => (
                <div
                  key={`${issue.fileName}-${idx}`}
                  className="flex items-start gap-2 text-amber-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong className="font-medium text-amber-200">
                      {issue.fileName}:
                    </strong>{' '}
                    {issue.reason}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss upload message"
              className="rounded-lg p-1 text-slate-400 hover:bg-[#263449] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Search & Sort Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by title, author, or format..."
            aria-label="Search library"
            className="w-full rounded-lg border border-[#263449] bg-[#182235] py-2 pr-9 pl-10 text-sm text-white placeholder-slate-400 outline-none transition-colors focus:border-[#38BDF8]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-xs text-slate-400">
            {filteredAndSortedBooks.length}{' '}
            {filteredAndSortedBooks.length === 1 ? 'book' : 'books'}
          </span>

          <label className="inline-flex items-center gap-2 rounded-lg border border-[#263449] bg-[#182235] px-3 py-2 text-sm text-slate-200">
            <ArrowUpDown className="h-4 w-4 text-[#38BDF8]" />
            <span className="sr-only">Sort books by</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              className="bg-transparent text-sm text-slate-100 outline-none"
            >
              <option value="recent" className="bg-[#182235]">
                Sort: Recent
              </option>
              <option value="title" className="bg-[#182235]">
                Sort: Title (A–Z)
              </option>
            </select>
          </label>
        </div>
      </div>

      {/* Book Grid / Empty States */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-80 animate-pulse rounded-xl border border-[#263449] bg-[#182235]"
            />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#263449] bg-[#182235]/70 px-6 py-12 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">
            Your library is empty
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Upload a PDF, EPUB, or TXT file above, or restore the built-in
            public-domain sample story.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
            >
              <Upload className="h-4 w-4" />
              Upload Book
            </button>
            <button
              type="button"
              onClick={() => void restoreSample()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-[#38BDF8]/50 hover:text-white"
            >
              <RotateCcw className="h-4 w-4 text-[#38BDF8]" />
              Restore Sample Story
            </button>
          </div>
        </div>
      ) : filteredAndSortedBooks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#263449] bg-[#182235]/70 px-6 py-10 text-center">
          <Search className="mx-auto h-8 w-8 text-slate-500" />
          <h2 className="mt-3 text-base font-semibold text-white">
            No matching books found
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            No books matched "{searchQuery}".
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-4 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-[#38BDF8] hover:border-[#38BDF8]/50"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredAndSortedBooks.map((book) => (
            <article
              key={book.id}
              className="flex flex-col justify-between rounded-xl border border-[#263449] bg-[#182235] p-4 transition-colors hover:border-[#38BDF8]/50"
            >
              <div>
                <Link to={`/read/${book.id}`} className="block">
                  <BookCover
                    title={book.title}
                    author={book.author}
                    format={book.format}
                    seed={book.id}
                  />
                </Link>

                <div className="mt-3.5 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/read/${book.id}`}
                      className="line-clamp-2 text-sm font-semibold text-white transition-colors hover:text-[#38BDF8]"
                    >
                      {book.title}
                    </Link>
                    {book.isSample && (
                      <span className="shrink-0 rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#38BDF8]">
                        Sample
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {book.author}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#263449] pt-3">
                <span className="text-xs text-slate-400">
                  {formatFileSize(book.fileSize)} •{' '}
                  {new Date(book.addedAt).toLocaleDateString()}
                </span>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/read/${book.id}`}
                    className="rounded-md bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#0B0F19]"
                  >
                    Read
                  </Link>
                  <button
                    type="button"
                    onClick={() => setBookToDelete(book)}
                    aria-label={`Delete ${book.title}`}
                    className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={bookToDelete !== null}
        title="Delete book?"
        message={
          bookToDelete
            ? `Remove "${bookToDelete.title}" from your library? This permanently deletes the stored file from IndexedDB.`
            : ''
        }
        confirmLabel="Delete Book"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setBookToDelete(null)}
      />
    </div>
  )
}
