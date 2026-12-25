import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getLanguageLabel } from '../lib/languages'
import type { ReviewStatus, VocabularyEntry } from '../types/vocabulary'

export type ReviewFilter = 'all' | 'learning' | 'new'

interface FlashcardReviewProps {
  open: boolean
  words: VocabularyEntry[]
  onRecordReview: (
    id: string,
    status: Extract<ReviewStatus, 'learning' | 'known'>,
  ) => Promise<void>
  onClose: () => void
}

const FILTER_OPTIONS: ReadonlyArray<{ value: ReviewFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'learning', label: 'Learning' },
  { value: 'new', label: 'New' },
]

export function FlashcardReview({
  open,
  words,
  onRecordReview,
  onClose,
}: FlashcardReviewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [sessionWords, setSessionWords] = useState<VocabularyEntry[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [knownCount, setKnownCount] = useState(0)
  const [learningCount, setLearningCount] = useState(0)
  const [isCompleted, setIsCompleted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const counts = useMemo(
    () => ({
      all: words.length,
      learning: words.filter((w) => w.reviewStatus === 'learning').length,
      new: words.filter((w) => w.reviewStatus === 'new').length,
    }),
    [words],
  )

  const startDeck = (selectedFilter: ReviewFilter, sourceWords: VocabularyEntry[]) => {
    const filtered =
      selectedFilter === 'all'
        ? sourceWords
        : sourceWords.filter((w) => w.reviewStatus === selectedFilter)
    setSessionWords(filtered)
    setCurrentIndex(0)
    setShowAnswer(false)
    setKnownCount(0)
    setLearningCount(0)
    setIsCompleted(false)
  }

  useEffect(() => {
    if (!open) return
    startDeck(filter, words)
    // Snapshot deck when modal opens or filter changes; don't reset mid-session when words update
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, filter])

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

  const currentCard = sessionWords[currentIndex] ?? null

  const advanceCard = () => {
    if (currentIndex + 1 >= sessionWords.length) {
      setIsCompleted(true)
      setShowAnswer(false)
    } else {
      setCurrentIndex((idx) => idx + 1)
      setShowAnswer(false)
    }
  }

  const handleMark = async (status: Extract<ReviewStatus, 'learning' | 'known'>) => {
    if (!currentCard || submitting) return
    setSubmitting(true)
    try {
      await onRecordReview(currentCard.id, status)
      if (status === 'known') {
        setKnownCount((c) => c + 1)
      } else {
        setLearningCount((c) => c + 1)
      }
      advanceCard()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Flashcard review"
    >
      <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#263449] bg-[#182235] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263449] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-white">
              Flashcard Review
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {/* Deck Filter */}
            <div
              role="group"
              aria-label="Filter cards to review"
              className="inline-flex rounded-lg border border-[#263449] bg-[#0B0F19] p-0.5 text-xs"
            >
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={filter === opt.value}
                  onClick={() => setFilter(opt.value)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    filter === opt.value
                      ? 'bg-[#38BDF8] text-[#0B0F19]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label} ({counts[opt.value]})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close review mode"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-[#263449] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {sessionWords.length === 0 ? (
            <div className="py-8 text-center">
              <BookOpen className="mx-auto h-9 w-9 text-slate-500" />
              <h3 className="mt-3 text-base font-semibold text-white">
                No cards to review
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                {words.length === 0
                  ? 'Save words while reading to practice them with flashcards.'
                  : `There are no "${filter}" cards right now. Try selecting "All".`}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-[#38BDF8] hover:border-[#38BDF8]/50"
              >
                Back to Vault
              </button>
            </div>
          ) : isCompleted ? (
            <div className="space-y-5 py-6 text-center" data-testid="review-summary">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
              <div>
                <h3 className="text-xl font-bold text-white">
                  Session Complete
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Reviewed {sessionWords.length}{' '}
                  {sessionWords.length === 1 ? 'card' : 'cards'}
                </p>
              </div>

              <div className="mx-auto grid max-w-xs grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <p className="text-xs text-emerald-300">Known</p>
                  <p
                    data-testid="review-summary-known"
                    className="mt-1 text-2xl font-bold text-white"
                  >
                    {knownCount}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <p className="text-xs text-amber-300">Need Practice</p>
                  <p
                    data-testid="review-summary-learning"
                    className="mt-1 text-2xl font-bold text-white"
                  >
                    {learningCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => startDeck(filter, words)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-slate-200 hover:border-[#38BDF8]/50 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4 text-[#38BDF8]" />
                  Review Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] hover:bg-sky-300"
                >
                  Back to Vault
                </button>
              </div>
            </div>
          ) : currentCard ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Card {currentIndex + 1} of {sessionWords.length}
                </span>
                <span className="capitalize">
                  Status: {currentCard.reviewStatus}
                </span>
              </div>

              {/* Flashcard Surface */}
              <div className="rounded-xl border border-[#263449] bg-[#0B0F19] p-6">
                <div className="text-center">
                  <h3
                    data-testid="flashcard-word"
                    className="text-3xl font-bold text-white"
                  >
                    {currentCard.word}
                  </h3>
                  {showAnswer && (
                    <div className="mt-1.5 flex items-center justify-center gap-2 text-xs text-slate-400">
                      {currentCard.phonetic && (
                        <span className="font-mono text-[#38BDF8]">
                          {currentCard.phonetic}
                        </span>
                      )}
                      {currentCard.partOfSpeech && (
                        <span className="uppercase tracking-wider">
                          {currentCard.partOfSpeech}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {showAnswer && (
                  <div
                    data-testid="flashcard-answer"
                    className="mt-6 space-y-3 border-t border-[#263449] pt-5 text-sm"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                        English Meaning
                      </p>
                      <p className="mt-1 text-slate-200">
                        {currentCard.englishDefinition ||
                          'No dictionary definition saved.'}
                      </p>
                    </div>

                    {(currentCard.wordTranslation ||
                      currentCard.meaningTranslation) && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                          Translation ({getLanguageLabel(currentCard.targetLanguage)})
                        </p>
                        {currentCard.wordTranslation && (
                          <p className="mt-1 font-medium text-white">
                            {currentCard.wordTranslation}
                          </p>
                        )}
                        {currentCard.meaningTranslation && (
                          <p className="mt-0.5 text-xs text-slate-300">
                            {currentCard.meaningTranslation}
                          </p>
                        )}
                      </div>
                    )}

                    {(currentCard.exampleSentence ||
                      currentCard.contextSentence) && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                          Example Sentence
                        </p>
                        <p className="mt-1 italic text-slate-300">
                          &ldquo;
                          {currentCard.exampleSentence ||
                            currentCard.contextSentence}
                          &rdquo;
                        </p>
                      </div>
                    )}

                    {currentCard.synonyms.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                          Synonyms
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {currentCard.synonyms.map((syn) => (
                            <span
                              key={syn}
                              className="rounded border border-[#263449] bg-[#182235] px-2 py-0.5 text-xs text-slate-300"
                            >
                              {syn}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              {!showAnswer ? (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAnswer(true)}
                    data-testid="show-answer-button"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
                  >
                    <Eye className="h-4 w-4" />
                    Show Answer
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleMark('known')}
                    disabled={submitting}
                    data-testid="know-word-button"
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-emerald-400 disabled:opacity-50"
                  >
                    Know This Word
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMark('learning')}
                    disabled={submitting}
                    data-testid="practice-word-button"
                    className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-amber-300 disabled:opacity-50"
                  >
                    Need More Practice
                  </button>
                  <button
                    type="button"
                    onClick={advanceCard}
                    disabled={submitting}
                    data-testid="next-card-button"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white"
                  >
                    Next Card
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
