import {
  Archive,
  ArrowUpDown,
  BookOpen,
  Check,
  Edit3,
  Layers,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { FlashcardReview } from '../components/FlashcardReview'
import { getLanguageLabel, SUPPORTED_LANGUAGES } from '../lib/languages'
import {
  deleteWord,
  listWords,
  recordReview,
  updateWordNotes,
} from '../services/vocabularyService'
import type { ReviewStatus, VocabularyEntry } from '../types/vocabulary'

type VaultSort = 'recent' | 'az'

const STATUS_BADGE_CLASSES: Record<ReviewStatus, string> = {
  new: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  learning: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  known: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
}

export function VaultPage() {
  const [words, setWords] = useState<VocabularyEntry[]>([])
  const [loading, setLoading] = useState(true)

  const [searchInput, setSearchInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [bookFilter, setBookFilter] = useState('all')
  const [languageFilter, setLanguageFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all')
  const [sortBy, setSortBy] = useState<VaultSort>('recent')

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [wordToDelete, setWordToDelete] = useState<VocabularyEntry | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)

  const loadVault = useCallback(async () => {
    const items = await listWords()
    setWords(items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    listWords()
      .then((items) => {
        if (active) setWords(items)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Debounced search query (250ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase())
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const bookOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const entry of words) {
      if (!map.has(entry.bookId)) {
        map.set(entry.bookId, entry.bookTitle)
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }))
  }, [words])

  const filteredWords = useMemo(() => {
    const filtered = words.filter((entry) => {
      if (bookFilter !== 'all' && entry.bookId !== bookFilter) return false
      if (languageFilter !== 'all' && entry.targetLanguage !== languageFilter) {
        return false
      }
      if (statusFilter !== 'all' && entry.reviewStatus !== statusFilter) {
        return false
      }
      if (debouncedQuery) {
        const haystack = [
          entry.word,
          entry.englishDefinition,
          entry.wordTranslation ?? '',
          entry.meaningTranslation ?? '',
          entry.contextSentence,
          entry.notes,
          entry.bookTitle,
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(debouncedQuery)) return false
      }
      return true
    })

    return [...filtered].sort((a, b) => {
      if (sortBy === 'az') {
        return a.word.localeCompare(b.word)
      }
      return b.dateSaved - a.dateSaved
    })
  }, [words, bookFilter, languageFilter, statusFilter, debouncedQuery, sortBy])

  const handleSaveNotes = async (id: string) => {
    const updated = await updateWordNotes(id, noteDraft.trim())
    if (updated) {
      setWords((prev) => prev.map((w) => (w.id === id ? updated : w)))
    }
    setEditingNoteId(null)
  }

  const handleConfirmDelete = async () => {
    if (!wordToDelete) return
    const targetId = wordToDelete.id
    setWordToDelete(null)
    await deleteWord(targetId)
    setWords((prev) => prev.filter((w) => w.id !== targetId))
  }

  const handleRecordReview = async (
    id: string,
    status: Extract<ReviewStatus, 'learning' | 'known'>,
  ) => {
    const updated = await recordReview(id, status)
    if (updated) {
      setWords((prev) => prev.map((w) => (w.id === id ? updated : w)))
    }
  }

  const resetFilters = () => {
    setSearchInput('')
    setDebouncedQuery('')
    setBookFilter('all')
    setLanguageFilter('all')
    setStatusFilter('all')
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Vocabulary Vault
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Words saved from your reading sessions, with context, translations,
            and notes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadVault()
            setReviewOpen(true)
          }}
          data-testid="start-review-button"
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
        >
          <Layers className="h-4 w-4" />
          Review ({words.length})
        </button>
      </header>

      {/* Search, Filters, and Sort */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search saved words, meanings, notes..."
            aria-label="Search vocabulary"
            className="w-full rounded-lg border border-[#263449] bg-[#182235] py-2 pr-9 pl-10 text-sm text-white placeholder-slate-400 outline-none transition-colors focus:border-[#38BDF8]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('')
                setDebouncedQuery('')
              }}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by source book"
          value={bookFilter}
          onChange={(event) => setBookFilter(event.target.value)}
          className="rounded-lg border border-[#263449] bg-[#182235] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
        >
          <option value="all" className="bg-[#182235]">
            All Books
          </option>
          {bookOptions.map((book) => (
            <option key={book.id} value={book.id} className="bg-[#182235]">
              {book.title}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter by language"
            value={languageFilter}
            onChange={(event) => setLanguageFilter(event.target.value)}
            className="rounded-lg border border-[#263449] bg-[#182235] px-2.5 py-2 text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
          >
            <option value="all" className="bg-[#182235]">
              All Langs
            </option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option
                key={lang.code}
                value={lang.code}
                className="bg-[#182235]"
              >
                {lang.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by review status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as 'all' | ReviewStatus)
            }
            className="rounded-lg border border-[#263449] bg-[#182235] px-2.5 py-2 text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
          >
            <option value="all" className="bg-[#182235]">
              All Status
            </option>
            <option value="new" className="bg-[#182235]">
              New
            </option>
            <option value="learning" className="bg-[#182235]">
              Learning
            </option>
            <option value="known" className="bg-[#182235]">
              Known
            </option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 rounded-lg border border-[#263449] bg-[#182235] px-3 py-2 text-sm text-slate-200">
          <ArrowUpDown className="h-4 w-4 shrink-0 text-[#38BDF8]" />
          <span className="sr-only">Sort words by</span>
          <select
            aria-label="Sort vocabulary"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as VaultSort)}
            className="w-full bg-transparent text-sm text-slate-100 outline-none"
          >
            <option value="recent" className="bg-[#182235]">
              Recently Saved
            </option>
            <option value="az" className="bg-[#182235]">
              A to Z
            </option>
          </select>
        </label>
      </div>

      {/* Vault List / Empty States */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-48 animate-pulse rounded-xl border border-[#263449] bg-[#182235]"
            />
          ))}
        </div>
      ) : words.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#263449] bg-[#182235]/70 px-6 py-12 text-center">
          <Archive className="mx-auto h-9 w-9 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">
            Your Vocabulary Vault is empty
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Select any word while reading a TXT, PDF, or EPUB book, then click{' '}
            <strong className="text-slate-200">Save to Vocabulary</strong> to
            build your personal word collection.
          </p>
          <Link
            to="/library"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
          >
            <BookOpen className="h-4 w-4" />
            Open Library
          </Link>
        </div>
      ) : filteredWords.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#263449] bg-[#182235]/70 px-6 py-10 text-center">
          <Search className="mx-auto h-8 w-8 text-slate-500" />
          <h2 className="mt-3 text-base font-semibold text-white">
            No matching words found
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Try clearing your search or changing the active filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-[#38BDF8] hover:border-[#38BDF8]/50"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredWords.map((entry) => {
            const isEditing = editingNoteId === entry.id
            return (
              <article
                key={entry.id}
                data-testid={`vault-card-${entry.wordKey}`}
                className="flex flex-col justify-between rounded-xl border border-[#263449] bg-[#182235] p-5"
              >
                <div className="space-y-3">
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h2 className="text-lg font-bold text-white">
                          {entry.word}
                        </h2>
                        {entry.phonetic && (
                          <span className="font-mono text-xs text-[#38BDF8]">
                            {entry.phonetic}
                          </span>
                        )}
                        {entry.partOfSpeech && (
                          <span className="rounded bg-[#0B0F19] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                            {entry.partOfSpeech}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                          STATUS_BADGE_CLASSES[entry.reviewStatus]
                        }`}
                      >
                        {entry.reviewStatus}
                        {entry.reviewCount > 0 ? ` (${entry.reviewCount})` : ''}
                      </span>

                      <button
                        type="button"
                        onClick={() => setWordToDelete(entry)}
                        aria-label={`Delete ${entry.word}`}
                        className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Definition & Translation */}
                  {entry.englishDefinition && (
                    <p className="text-sm leading-relaxed text-slate-200">
                      {entry.englishDefinition}
                    </p>
                  )}

                  {entry.targetLanguage !== 'en' &&
                    (entry.wordTranslation || entry.meaningTranslation) && (
                      <div className="rounded-lg border border-[#263449] bg-[#0B0F19]/60 p-2.5 text-xs">
                        <span className="font-semibold text-[#38BDF8]">
                          English → {getLanguageLabel(entry.targetLanguage)}:
                        </span>{' '}
                        {entry.wordTranslation && (
                          <span className="font-medium text-white">
                            {entry.wordTranslation}
                          </span>
                        )}
                        {entry.meaningTranslation && (
                          <p className="mt-1 text-slate-300">
                            {entry.meaningTranslation}
                          </p>
                        )}
                      </div>
                    )}

                  {/* Context & Example */}
                  {entry.contextSentence && (
                    <p className="border-l-2 border-[#38BDF8]/50 pl-3 text-xs italic leading-relaxed text-slate-300">
                      &ldquo;{entry.contextSentence}&rdquo;
                    </p>
                  )}

                  {entry.exampleSentence && (
                    <p className="text-xs text-slate-400">
                      <span className="font-medium text-slate-300">
                        Example:
                      </span>{' '}
                      &ldquo;{entry.exampleSentence}&rdquo;
                    </p>
                  )}

                  {entry.synonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">
                        Synonyms:
                      </span>
                      {entry.synonyms.slice(0, 5).map((syn) => (
                        <span
                          key={syn}
                          className="rounded border border-[#263449] bg-[#0B0F19] px-1.5 py-0.5 text-[11px] text-slate-300"
                        >
                          {syn}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Personal Notes + Source Footer */}
                <div className="mt-4 space-y-3 border-t border-[#263449] pt-3">
                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={noteDraft}
                        onChange={(event) => setNoteDraft(event.target.value)}
                        placeholder="Write a personal note or memory tip..."
                        aria-label="Personal note"
                        className="w-full rounded-lg border border-[#263449] bg-[#0B0F19] p-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#38BDF8]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="rounded-md border border-[#263449] px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveNotes(entry.id)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#38BDF8] px-2.5 py-1 text-xs font-semibold text-[#0B0F19] hover:bg-sky-300"
                        >
                          <Check className="h-3 w-3" />
                          Save note
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <p className="text-slate-300">
                        <span className="font-medium text-slate-400">
                          Note:
                        </span>{' '}
                        {entry.notes ? (
                          entry.notes
                        ) : (
                          <span className="italic text-slate-500">
                            No note yet
                          </span>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(entry.id)
                          setNoteDraft(entry.notes)
                        }}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#38BDF8] hover:text-sky-300"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="truncate">
                      {entry.bookTitle} • {entry.location}
                    </span>
                    <span>
                      Saved {new Date(entry.dateSaved).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {reviewOpen && (
        <FlashcardReview
          words={words}
          onRecordReview={handleRecordReview}
          onClose={() => setReviewOpen(false)}
        />
      )}

      <ConfirmDialog
        open={wordToDelete !== null}
        title="Delete saved word?"
        message={
          wordToDelete
            ? `Remove "${wordToDelete.word}" from your Vocabulary Vault?`
            : ''
        }
        confirmLabel="Delete Word"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setWordToDelete(null)}
      />
    </div>
  )
}
