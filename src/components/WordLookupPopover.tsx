import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  BookOpenCheck,
  Check,
  Languages,
  RefreshCw,
  Trash2,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { loadDictionaryPreferences } from '../lib/dictionaryPrefs'
import { getLanguageLabel, SUPPORTED_LANGUAGES } from '../lib/languages'
import type { SelectedWordInfo } from '../lib/textSelection'
import { lookupWord } from '../services/dictionaryService'
import { addWordToStreak } from '../services/streakStorage'
import {
  translateText,
  type TranslationResult,
} from '../services/translationService'
import {
  deleteWord,
  findSavedWord,
  normalizeWordKey,
  saveWord,
} from '../services/vocabularyService'
import type { DictionaryLookupResult } from '../types/dictionary'
import type { VocabularyEntry } from '../types/vocabulary'

interface WordLookupPopoverProps {
  selection: SelectedWordInfo | null
  bookId: string
  bookTitle: string
  locationLabel: string
  targetLanguage: string
  onChangeTargetLanguage: (code: string) => void
  onClose: () => void
}

interface FloatingPosition {
  top: number
  left: number
  maxHeight: number
}

const LOADING_LOOKUP_STATE = { status: 'loading' } as const
const LOADING_TRANSLATION_STATE = { status: 'loading' } as const

function useIsMobile(breakpointPx = 640): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpointPx : false,
  )

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`)
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [breakpointPx])

  return isMobile
}

function highlightWordInSentence(sentence: string, word: string) {
  if (!word) return sentence
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'i')
  const parts = sentence.split(regex)
  if (parts.length === 1) return sentence

  return parts.map((part, idx) =>
    idx === 1 ? (
      <mark
        key={idx}
        className="rounded bg-[#38BDF8]/20 px-1 text-[#38BDF8]"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  )
}

function collectUniqueTerms(
  lists: string[][],
  limit = 8,
): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const list of lists) {
    for (const item of list) {
      const clean = item.trim()
      if (!clean || seen.has(clean.toLowerCase())) continue
      seen.add(clean.toLowerCase())
      out.push(clean)
      if (out.length >= limit) return out
    }
  }
  return out
}

export const WordLookupPopover = forwardRef<HTMLDivElement, WordLookupPopoverProps>(
  function WordLookupPopover(
    {
      selection,
      bookId,
      bookTitle,
      locationLabel,
      targetLanguage,
      onChangeTargetLanguage,
      onClose,
    },
    ref,
  ) {
    const innerRef = useRef<HTMLDivElement | null>(null)
    const audioRef = useRef<HTMLAudioElement | null>(null)
    const autoPlayedKeyRef = useRef<string | null>(null)

    const setMergedRef = useCallback(
      (node: HTMLDivElement | null) => {
        innerRef.current = node
        if (typeof ref === 'function') {
          ref(node)
        } else if (ref) {
          ref.current = node
        }
      },
      [ref],
    )

    const isMobile = useIsMobile()
    const [retryTick, setRetryTick] = useState(0)
    const [translationRetryTick, setTranslationRetryTick] = useState(0)
    const [resolvedLookup, setResolvedLookup] = useState<{
      key: string
      result: DictionaryLookupResult
    } | null>(null)
    const [resolvedWordTx, setResolvedWordTx] = useState<{
      key: string
      result: TranslationResult
    } | null>(null)
    const [resolvedMeaningTx, setResolvedMeaningTx] = useState<{
      key: string
      result: TranslationResult
    } | null>(null)
    const [savedState, setSavedState] = useState<{
      key: string
      entry: VocabularyEntry | null
      justSaved?: boolean
    } | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const [isPlaying, setIsPlaying] = useState(false)
    const [position, setPosition] = useState<FloatingPosition>({
      top: 80,
      left: 16,
      maxHeight: 460,
    })

    const lookupKey = selection ? `${selection.lookupTerm}::${retryTick}` : ''
    const lookupState: { status: 'loading' } | DictionaryLookupResult =
      resolvedLookup && resolvedLookup.key === lookupKey
        ? resolvedLookup.result
        : LOADING_LOOKUP_STATE

    const entry = lookupState.status === 'found' ? lookupState.entry : null
    const firstDefinition =
      entry?.meanings[0]?.definitions[0]?.definition ?? null
    const resolvedWord = entry?.word ?? selection?.word ?? ''
    const saveCheckKey = selection
      ? `${bookId}::${normalizeWordKey(resolvedWord)}`
      : ''

    const currentSavedEntry =
      savedState && savedState.key === saveCheckKey ? savedState.entry : null
    const showSavedConfirmation =
      Boolean(savedState && savedState.key === saveCheckKey && savedState.justSaved)

    const showTranslation = targetLanguage !== 'en'
    const wordTxKey =
      selection && showTranslation
        ? `${selection.lookupTerm}::${targetLanguage}::${translationRetryTick}`
        : ''
    const meaningTxKey =
      selection && showTranslation && firstDefinition
        ? `${firstDefinition}::${targetLanguage}::${translationRetryTick}`
        : ''

    const wordTxState: { status: 'loading' } | TranslationResult | null =
      !showTranslation || !selection
        ? null
        : resolvedWordTx && resolvedWordTx.key === wordTxKey
          ? resolvedWordTx.result
          : LOADING_TRANSLATION_STATE

    const meaningTxState: { status: 'loading' } | TranslationResult | null =
      !showTranslation || !selection || !firstDefinition
        ? null
        : resolvedMeaningTx && resolvedMeaningTx.key === meaningTxKey
          ? resolvedMeaningTx.result
          : LOADING_TRANSLATION_STATE

    const hasSpeechSupport =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'

    // Close on Escape
    useEffect(() => {
      if (!selection) return
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          onClose()
        }
      }
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }, [selection, onClose])

    const playAudioForWord = useCallback(
      (targetWord: string, apiAudioUrl?: string) => {
        const dictPrefs = loadDictionaryPreferences()
        if (audioRef.current) {
          audioRef.current.pause()
          audioRef.current.currentTime = 0
          audioRef.current = null
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel()
        }
        setIsPlaying(false)

        const speakWithTts = () => {
          if (!hasSpeechSupport) {
            setIsPlaying(false)
            return
          }
          window.speechSynthesis.cancel()
          const utterance = new SpeechSynthesisUtterance(targetWord)
          utterance.lang = 'en-US'
          utterance.rate = dictPrefs.speechRate
          if (dictPrefs.preferredVoiceUri) {
            const matchedVoice = window.speechSynthesis
              .getVoices()
              .find((v) => v.voiceURI === dictPrefs.preferredVoiceUri)
            if (matchedVoice) {
              utterance.voice = matchedVoice
            }
          }
          utterance.onend = () => setIsPlaying(false)
          utterance.onerror = () => setIsPlaying(false)
          setIsPlaying(true)
          window.speechSynthesis.speak(utterance)
        }

        if (apiAudioUrl) {
          const audio = new Audio(apiAudioUrl)
          audio.playbackRate = dictPrefs.speechRate
          audioRef.current = audio
          setIsPlaying(true)
          audio.onended = () => {
            if (audioRef.current === audio) {
              audioRef.current = null
              setIsPlaying(false)
            }
          }
          audio.onerror = () => {
            if (audioRef.current === audio) {
              audioRef.current = null
            }
            speakWithTts()
          }
          void audio.play().catch(() => {
            speakWithTts()
          })
          return
        }

        speakWithTts()
      },
      [hasSpeechSupport],
    )

    // Fetch dictionary entry when selected word changes
    useEffect(() => {
      if (!selection) return

      let cancelled = false
      const targetKey = `${selection.lookupTerm}::${retryTick}`

      void lookupWord(selection.lookupTerm).then((result) => {
        if (!cancelled) {
          setResolvedLookup({ key: targetKey, result })
          if (result.status === 'found') {
            void addWordToStreak(result.entry.word)
            const dictPrefs = loadDictionaryPreferences()
            if (
              dictPrefs.autoPlayPronunciation &&
              autoPlayedKeyRef.current !== targetKey
            ) {
              autoPlayedKeyRef.current = targetKey
              playAudioForWord(result.entry.word, result.entry.audioUrl)
            }
          }
        }
      })

      return () => {
        cancelled = true
      }
    }, [selection, retryTick, playAudioForWord])

    // Check if the word is already saved for the current book
    useEffect(() => {
      if (!selection || !resolvedWord) return

      let cancelled = false
      const targetKey = `${bookId}::${normalizeWordKey(resolvedWord)}`

      void findSavedWord(bookId, resolvedWord).then((existing) => {
        if (!cancelled) {
          setSavedState({ key: targetKey, entry: existing })
        }
      })

      return () => {
        cancelled = true
      }
    }, [selection, bookId, resolvedWord])

    // Translate the selected word (cancels stale requests on word or language change)
    useEffect(() => {
      if (!selection || targetLanguage === 'en') return

      const controller = new AbortController()
      const targetKey = `${selection.lookupTerm}::${targetLanguage}::${translationRetryTick}`

      void translateText(selection.lookupTerm, targetLanguage, {
        signal: controller.signal,
      }).then((result) => {
        if (!controller.signal.aborted && result.status !== 'cancelled') {
          setResolvedWordTx({ key: targetKey, result })
        }
      })

      return () => {
        controller.abort()
      }
    }, [selection, targetLanguage, translationRetryTick])

    // Translate the first English definition once available
    useEffect(() => {
      if (!selection || targetLanguage === 'en' || !firstDefinition) return

      const controller = new AbortController()
      const targetKey = `${firstDefinition}::${targetLanguage}::${translationRetryTick}`

      void translateText(firstDefinition, targetLanguage, {
        signal: controller.signal,
      }).then((result) => {
        if (!controller.signal.aborted && result.status !== 'cancelled') {
          setResolvedMeaningTx({ key: targetKey, result })
        }
      })

      return () => {
        controller.abort()
      }
    }, [selection, firstDefinition, targetLanguage, translationRetryTick])

    // Stop any active audio on selection change or unmount
    const stopAudio = useCallback(() => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.currentTime = 0
        audioRef.current = null
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
      setIsPlaying(false)
    }, [])

    useEffect(() => {
      return () => stopAudio()
    }, [selection, stopAudio])

    // Position floating desktop popover cleanly without covering the selected word or overflowing screen
    useLayoutEffect(() => {
      if (!selection || isMobile) return
      const el = innerRef.current
      if (!el) return

      const updatePosition = () => {
        const margin = 12
        const gap = 10
        const vw = window.innerWidth
        const vh = window.innerHeight
        const rect = selection.rect

        const measured = el.getBoundingClientRect()
        const popWidth = Math.min(measured.width || 400, vw - margin * 2)
        const popHeight = measured.height || 320

        const spaceBelow = vh - rect.bottom - gap - margin
        const spaceAbove = rect.top - gap - margin

        let top: number
        let maxHeight: number

        if (spaceBelow >= popHeight || spaceBelow >= spaceAbove) {
          top = rect.bottom + gap
          maxHeight = Math.max(180, Math.min(480, spaceBelow))
        } else {
          maxHeight = Math.max(180, Math.min(480, spaceAbove))
          const effectiveHeight = Math.min(popHeight, maxHeight)
          top = Math.max(margin, rect.top - gap - effectiveHeight)
        }

        if (top + Math.min(popHeight, maxHeight) > vh - margin) {
          top = Math.max(margin, vh - margin - Math.min(popHeight, maxHeight))
        }

        const centeredLeft = rect.left + rect.width / 2 - popWidth / 2
        const left = Math.max(
          margin,
          Math.min(vw - popWidth - margin, centeredLeft),
        )

        setPosition({
          top: Math.round(top),
          left: Math.round(left),
          maxHeight: Math.round(maxHeight),
        })
      }

      updatePosition()
      window.addEventListener('resize', updatePosition)
      return () => window.removeEventListener('resize', updatePosition)
    }, [
      selection,
      resolvedLookup,
      lookupKey,
      resolvedWordTx,
      wordTxKey,
      resolvedMeaningTx,
      meaningTxKey,
      savedState,
      isMobile,
    ])

    if (!selection) return null

    const apiAudioUrl = entry?.audioUrl
    const canSpeak = Boolean(apiAudioUrl) || hasSpeechSupport

    const handlePlayPronunciation = () => {
      const targetWord = entry?.word ?? selection.word
      playAudioForWord(targetWord, apiAudioUrl)
    }

    const handleSaveWord = async () => {
      if (isSaving || currentSavedEntry) return
      setIsSaving(true)
      try {
        const allSynonyms = collectUniqueTerms(
          (entry?.meanings ?? []).map((m) => m.synonyms),
        )
        const allAntonyms = collectUniqueTerms(
          (entry?.meanings ?? []).map((m) => m.antonyms),
        )
        const firstExample = (entry?.meanings ?? [])
          .flatMap((m) => m.definitions)
          .find((d) => Boolean(d.example))?.example

        const result = await saveWord({
          word: resolvedWord,
          phonetic: entry?.phonetic,
          englishDefinition: firstDefinition ?? '',
          partOfSpeech: entry?.meanings[0]?.partOfSpeech ?? '',
          wordTranslation:
            wordTxState?.status === 'found'
              ? wordTxState.translatedText
              : undefined,
          meaningTranslation:
            meaningTxState?.status === 'found'
              ? meaningTxState.translatedText
              : undefined,
          targetLanguage,
          synonyms: allSynonyms,
          antonyms: allAntonyms,
          exampleSentence: firstExample,
          contextSentence: selection.sentence,
          bookId,
          bookTitle,
          location: locationLabel,
        })

        setSavedState({
          key: saveCheckKey,
          entry: result.entry,
          justSaved: !result.duplicate,
        })
      } finally {
        setIsSaving(false)
      }
    }

    const handleRemoveSavedWord = async () => {
      if (!currentSavedEntry || isSaving) return
      setIsSaving(true)
      try {
        await deleteWord(currentSavedEntry.id)
        setSavedState({
          key: saveCheckKey,
          entry: null,
          justSaved: false,
        })
      } finally {
        setIsSaving(false)
      }
    }

    const translationError =
      wordTxState?.status === 'error'
        ? wordTxState
        : meaningTxState?.status === 'error'
          ? meaningTxState
          : null

    const renderTranslationValue = (
      state: { status: 'loading' } | TranslationResult | null,
      testId: string,
    ) => {
      if (!state || state.status === 'loading') {
        return <div className="mt-1 h-4 w-2/3 animate-pulse rounded bg-[#263449]" />
      }
      if (state.status === 'found') {
        return (
          <p data-testid={testId} className="mt-1 text-sm font-medium text-white">
            {state.translatedText}
          </p>
        )
      }
      if (state.status === 'no_translation') {
        return (
          <p data-testid={testId} className="mt-1 text-xs italic text-slate-400">
            {state.reason === 'unchanged'
              ? 'No translation found (returned unchanged English text).'
              : 'No translation found.'}
          </p>
        )
      }
      if (state.status === 'error') {
        return (
          <p className="mt-1 text-xs text-rose-300">{state.message}</p>
        )
      }
      return null
    }

    const cardContent = (
      <>
        {/* Popover Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#263449] px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2
                data-testid="lookup-word"
                className="truncate text-lg font-bold text-white"
              >
                {entry?.word ?? selection.word}
              </h2>
              {entry?.phonetic && (
                <span className="font-mono text-xs text-[#38BDF8]">
                  {entry.phonetic}
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {canSpeak ? (
                <button
                  type="button"
                  onClick={handlePlayPronunciation}
                  aria-label="Play pronunciation"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#263449] bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-[#38BDF8]"
                >
                  <Volume2
                    className={`h-3.5 w-3.5 ${isPlaying ? 'text-[#38BDF8]' : ''}`}
                  />
                  <span>{isPlaying ? 'Playing...' : 'Listen'}</span>
                </button>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Pronunciation audio is unavailable in this browser.
                </p>
              )}

              {/* Popover Language Selector */}
              <label className="inline-flex items-center gap-1.5 rounded-md border border-[#263449] bg-[#0B0F19] px-2 py-1 text-xs text-slate-200">
                <Languages className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span className="sr-only">Translation language</span>
                <select
                  aria-label="Popover translation language"
                  data-testid="popover-language-select"
                  value={targetLanguage}
                  onChange={(event) => onChangeTargetLanguage(event.target.value)}
                  className="bg-transparent text-xs text-slate-100 outline-none"
                >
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
              </label>

              {/* Save / Saved + Remove */}
              {currentSavedEntry ? (
                <div className="inline-flex items-center overflow-hidden rounded-md border border-emerald-500/40 bg-emerald-500/10 text-xs">
                  <span
                    data-testid="saved-word-badge"
                    className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-emerald-300"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    Saved
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRemoveSavedWord()}
                    disabled={isSaving}
                    aria-label="Remove from Vocabulary"
                    className="inline-flex items-center gap-1 border-l border-emerald-500/30 px-2 py-1 text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSaveWord()}
                  disabled={lookupState.status === 'loading' || isSaving}
                  data-testid="save-vocabulary-button"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#38BDF8] px-2.5 py-1 text-xs font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save to Vocabulary'}</span>
                </button>
              )}
            </div>

            {showSavedConfirmation && (
              <p
                role="status"
                data-testid="save-confirmation"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-300"
              >
                <Check className="h-3.5 w-3.5" />
                Saved to Vocabulary Vault.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close word lookup"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-[#263449] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-sm">
          {/* Translation Section (hidden when English is selected) */}
          {showTranslation && (
            <div
              data-testid="translation-section"
              className="space-y-2.5 rounded-lg border border-[#263449] bg-[#0B0F19]/80 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid="translation-language-pair"
                  className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]"
                >
                  English → {getLanguageLabel(targetLanguage)}
                </span>
                {wordTxState?.status === 'found' && wordTxState.fromCache && (
                  <span className="rounded bg-[#182235] px-1.5 py-0.5 text-[10px] text-slate-400">
                    Cached
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-[11px] font-medium text-slate-400">
                  Word translation
                </h3>
                {renderTranslationValue(wordTxState, 'word-translation-value')}
              </div>

              {firstDefinition && (
                <div className="border-t border-[#263449]/70 pt-2">
                  <h3 className="text-[11px] font-medium text-slate-400">
                    Meaning translation
                  </h3>
                  {renderTranslationValue(
                    meaningTxState,
                    'meaning-translation-value',
                  )}
                </div>
              )}

              {translationError && (
                <button
                  type="button"
                  onClick={() => setTranslationRetryTick((tick) => tick + 1)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/40 bg-[#182235] px-2.5 py-1 text-xs font-medium text-rose-100 hover:bg-[#263449]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry translation
                </button>
              )}
            </div>
          )}

          {/* Captured Sentence Context */}
          <div className="rounded-lg border border-[#263449] bg-[#0B0F19]/80 p-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
              In this sentence
            </h3>
            <p
              data-testid="lookup-context-sentence"
              className="mt-1.5 text-xs leading-relaxed text-slate-200"
            >
              {highlightWordInSentence(selection.sentence, selection.word)}
            </p>
          </div>

          {/* English Dictionary Body */}
          {lookupState.status === 'loading' ? (
            <div data-testid="lookup-skeleton" className="space-y-3">
              <div className="h-3.5 w-20 animate-pulse rounded bg-[#263449]" />
              <div className="space-y-2">
                <div className="h-3 w-full animate-pulse rounded bg-[#263449]" />
                <div className="h-3 w-5/6 animate-pulse rounded bg-[#263449]" />
              </div>
              <div className="h-3.5 w-16 animate-pulse rounded bg-[#263449]" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-[#263449]" />
            </div>
          ) : lookupState.status === 'not_found' ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#263449] bg-[#0B0F19]/50 p-3 text-xs text-slate-300">
              <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>
                No dictionary entry found for &ldquo;{lookupState.word}&rdquo;.
              </span>
            </div>
          ) : lookupState.status === 'error' ? (
            <div className="space-y-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <div className="flex items-start gap-2">
                {lookupState.kind === 'network' ? (
                  <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                )}
                <span>{lookupState.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setRetryTick((tick) => tick + 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/40 bg-[#0B0F19]/60 px-2.5 py-1 text-xs font-medium text-rose-100 hover:bg-[#0B0F19]"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {lookupState.entry.meanings.map((meaning, mIdx) => (
                <section
                  key={`${meaning.partOfSpeech}-${mIdx}`}
                  className="space-y-2"
                >
                  <span className="inline-block rounded bg-[#38BDF8]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#38BDF8]">
                    {meaning.partOfSpeech}
                  </span>

                  <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-200">
                    {meaning.definitions.map((def, dIdx) => (
                      <li key={dIdx} className="space-y-1">
                        <p>{def.definition}</p>
                        {def.example && (
                          <p className="italic text-slate-400">
                            &ldquo;{def.example}&rdquo;
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>

                  {meaning.synonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-medium text-slate-400">
                        Synonyms:
                      </span>
                      {meaning.synonyms.map((syn) => (
                        <span
                          key={syn}
                          className="rounded border border-[#263449] bg-[#0B0F19] px-1.5 py-0.5 text-[11px] text-slate-300"
                        >
                          {syn}
                        </span>
                      ))}
                    </div>
                  )}

                  {meaning.antonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-medium text-slate-400">
                        Antonyms:
                      </span>
                      {meaning.antonyms.map((ant) => (
                        <span
                          key={ant}
                          className="rounded border border-[#263449] bg-[#0B0F19] px-1.5 py-0.5 text-[11px] text-slate-300"
                        >
                          {ant}
                        </span>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Footer Attribution Note */}
        <div className="border-t border-[#263449] px-4 py-2 text-[11px] text-slate-400">
          The selected word and its meaning are sent to dictionaryapi.dev and
          MyMemory for translation.
        </div>
      </>
    )

    if (isMobile) {
      return (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/45"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onClose()
            }
          }}
        >
          <div
            ref={setMergedRef}
            role="dialog"
            aria-label={`Word lookup for ${selection.word}`}
            data-testid="word-lookup-popover"
            className="flex max-h-[70vh] w-full flex-col rounded-t-2xl border-t border-[#263449] bg-[#182235] text-slate-100 shadow-2xl"
          >
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-[#263449]" />
            {cardContent}
          </div>
        </div>
      )
    }

    return (
      <div
        ref={setMergedRef}
        role="dialog"
        aria-label={`Word lookup for ${selection.word}`}
        data-testid="word-lookup-popover"
        className="fixed z-50 flex w-[410px] max-w-[calc(100vw-24px)] flex-col rounded-xl border border-[#263449] bg-[#182235] text-slate-100 shadow-2xl"
        style={{
          top: `${position.top}px`,
          left: `${position.left}px`,
          maxHeight: `${position.maxHeight}px`,
        }}
      >
        {cardContent}
      </div>
    )
  },
)
