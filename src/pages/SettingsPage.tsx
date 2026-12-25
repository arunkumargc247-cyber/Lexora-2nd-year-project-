import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  Download,
  Languages,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  loadDictionaryPreferences,
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  saveDictionaryPreferences,
  type DictionaryPreferences,
} from '../lib/dictionaryPrefs'
import {
  loadTargetLanguage,
  saveTargetLanguage,
  SUPPORTED_LANGUAGES,
} from '../lib/languages'
import {
  DEFAULT_FONT_SIZE,
  FONT_SIZE_STEP,
  LINE_HEIGHT_OPTIONS,
  loadReaderPreferences,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  READER_THEME_STYLES,
  saveReaderPreferences,
  type ReaderPreferences,
  type ReaderTheme,
} from '../lib/readerPrefs'
import { clearEntireLibrary } from '../lib/storage'
import {
  loadStreakNotificationsEnabled,
  saveStreakNotificationsEnabled,
} from '../lib/streakPrefs'
import { getLocalDateString } from '../services/streakService'
import { clearStreakAndStats } from '../services/streakStorage'
import {
  clearAllVocabulary,
  importVocabularyEntries,
  listWords,
} from '../services/vocabularyService'
import type { ReviewStatus, VocabularyEntry } from '../types/vocabulary'

type ClearAction = 'vocabulary' | 'stats' | 'library' | null

const MAX_IMPORT_BYTES = 10 * 1024 * 1024
const VALID_STATUSES = new Set<ReviewStatus>(['new', 'learning', 'known'])

function validateImportedEntries(raw: unknown): VocabularyEntry[] {
  const candidates = Array.isArray(raw)
    ? raw
    : raw &&
        typeof raw === 'object' &&
        'entries' in raw &&
        Array.isArray((raw as { entries: unknown }).entries)
      ? (raw as { entries: unknown[] }).entries
      : null

  if (!candidates) {
    throw new Error(
      'Invalid backup format. Expected a JSON array or an object with an "entries" array.',
    )
  }

  const valid: VocabularyEntry[] = []

  for (const item of candidates) {
    if (!item || typeof item !== 'object') {
      throw new Error('Backup contains an invalid vocabulary entry.')
    }
    const obj = item as Record<string, unknown>

    if (typeof obj.word !== 'string' || obj.word.trim().length === 0) {
      throw new Error('Every vocabulary entry must include a valid "word".')
    }
    if (typeof obj.bookId !== 'string' || typeof obj.bookTitle !== 'string') {
      throw new Error('Every vocabulary entry must include "bookId" and "bookTitle".')
    }

    const reviewStatus: ReviewStatus =
      typeof obj.reviewStatus === 'string' &&
      VALID_STATUSES.has(obj.reviewStatus as ReviewStatus)
        ? (obj.reviewStatus as ReviewStatus)
        : 'new'

    valid.push({
      id: typeof obj.id === 'string' ? obj.id : crypto.randomUUID(),
      word: obj.word.trim(),
      wordKey: obj.word.trim().toLowerCase(),
      phonetic: typeof obj.phonetic === 'string' ? obj.phonetic : undefined,
      englishDefinition:
        typeof obj.englishDefinition === 'string' ? obj.englishDefinition : '',
      partOfSpeech:
        typeof obj.partOfSpeech === 'string' ? obj.partOfSpeech : '',
      wordTranslation:
        typeof obj.wordTranslation === 'string'
          ? obj.wordTranslation
          : undefined,
      meaningTranslation:
        typeof obj.meaningTranslation === 'string'
          ? obj.meaningTranslation
          : undefined,
      targetLanguage:
        typeof obj.targetLanguage === 'string' ? obj.targetLanguage : 'en',
      synonyms: Array.isArray(obj.synonyms)
        ? obj.synonyms.filter((s): s is string => typeof s === 'string')
        : [],
      antonyms: Array.isArray(obj.antonyms)
        ? obj.antonyms.filter((s): s is string => typeof s === 'string')
        : [],
      exampleSentence:
        typeof obj.exampleSentence === 'string'
          ? obj.exampleSentence
          : undefined,
      contextSentence:
        typeof obj.contextSentence === 'string' ? obj.contextSentence : '',
      bookId: obj.bookId,
      bookTitle: obj.bookTitle,
      location: typeof obj.location === 'string' ? obj.location : '',
      dateSaved:
        typeof obj.dateSaved === 'number' ? obj.dateSaved : Date.now(),
      reviewStatus,
      reviewCount: typeof obj.reviewCount === 'number' ? obj.reviewCount : 0,
      lastReviewedAt:
        typeof obj.lastReviewedAt === 'number' ? obj.lastReviewedAt : null,
      notes: typeof obj.notes === 'string' ? obj.notes : '',
    })
  }

  return valid
}

const THEME_KEYS: readonly ReaderTheme[] = ['dark', 'sepia', 'light']

export function SettingsPage() {
  const importInputRef = useRef<HTMLInputElement>(null)

  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(() =>
    loadReaderPreferences(),
  )
  const [dictPrefs, setDictPrefs] = useState<DictionaryPreferences>(() =>
    loadDictionaryPreferences(),
  )
  const [targetLanguage, setTargetLanguage] = useState(() =>
    loadTargetLanguage(),
  )
  const [streakNotifications, setStreakNotifications] = useState(() =>
    loadStreakNotificationsEnabled(),
  )
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [backupMessage, setBackupMessage] = useState<{
    kind: 'success' | 'error'
    text: string
  } | null>(null)
  const [clearTarget, setClearTarget] = useState<ClearAction>(null)
  const [clearNotice, setClearNotice] = useState<string | null>(null)

  const hasSpeechSupport =
    typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    if (!hasSpeechSupport) return

    const updateVoices = () => {
      const list = window.speechSynthesis.getVoices()
      setVoices(list)
    }

    updateVoices()
    window.speechSynthesis.addEventListener('voiceschanged', updateVoices)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', updateVoices)
    }
  }, [hasSpeechSupport])

  const updateReaderPrefs = (next: ReaderPreferences) => {
    setReaderPrefs(next)
    saveReaderPreferences(next)
  }

  const updateDictPrefs = (next: DictionaryPreferences) => {
    setDictPrefs(next)
    saveDictionaryPreferences(next)
  }

  const handleLanguageChange = (code: string) => {
    setTargetLanguage(code)
    saveTargetLanguage(code)
  }

  const handleToggleNotifications = () => {
    const next = !streakNotifications
    setStreakNotifications(next)
    saveStreakNotificationsEnabled(next)
  }

  const handleExportVocabulary = async () => {
    const entries = await listWords()
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      entries,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `lexora-vocabulary-${getLocalDateString()}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setBackupMessage({
      kind: 'success',
      text: `Exported ${entries.length} ${entries.length === 1 ? 'word' : 'words'} to JSON.`,
    })
  }

  const handleImportVocabulary = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (file.size === 0 || file.size > MAX_IMPORT_BYTES) {
      setBackupMessage({
        kind: 'error',
        text: 'Please choose a valid non-empty JSON file under 10 MB.',
      })
      return
    }

    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as unknown
      const validEntries = validateImportedEntries(parsed)
      const { added, skipped } = await importVocabularyEntries(validEntries)
      setBackupMessage({
        kind: 'success',
        text: `Imported ${added} ${added === 1 ? 'word' : 'words'} (${skipped} duplicate${skipped === 1 ? '' : 's'} skipped).`,
      })
    } catch (err) {
      setBackupMessage({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not import this JSON file. Please verify its format.',
      })
    }
  }

  const handleConfirmClear = async () => {
    const action = clearTarget
    setClearTarget(null)
    if (!action) return

    if (action === 'vocabulary') {
      await clearAllVocabulary()
      setClearNotice('All saved vocabulary words have been deleted.')
    } else if (action === 'stats') {
      await clearStreakAndStats()
      setClearNotice('Reading stats and streak history have been cleared.')
    } else if (action === 'library') {
      await clearEntireLibrary()
      setClearNotice('All books and cached reader files have been deleted.')
    }
  }

  const clearDialogDetails: Record<
    Exclude<ClearAction, null>,
    { title: string; message: string; confirmLabel: string }
  > = {
    vocabulary: {
      title: 'Clear saved vocabulary?',
      message:
        'This will permanently delete every saved word, translation, review progress, and personal note from your Vocabulary Vault. This action cannot be undone.',
      confirmLabel: 'Clear Vocabulary',
    },
    stats: {
      title: 'Clear reading stats?',
      message:
        'This will permanently delete all daily/weekly reading time history, distinct looked-up word counts, and your current and longest streak data. This action cannot be undone.',
      confirmLabel: 'Clear Stats',
    },
    library: {
      title: 'Clear entire library?',
      message:
        'This will permanently delete all uploaded books, the sample book, reading positions, and cached EPUB location data from IndexedDB. This action cannot be undone.',
      confirmLabel: 'Clear Library',
    },
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Customize your reading defaults, pronunciation, backups, and local
          storage.
        </p>
      </header>

      <div className="space-y-5">
        {/* Reading & Translation Defaults */}
        <section className="space-y-5 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div className="flex items-center gap-2.5 border-b border-[#263449] pb-3">
            <BookOpen className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-white">
              Reading & Translation Defaults
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Translation Language */}
            <label className="space-y-1.5 text-sm">
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                <Languages className="h-4 w-4 text-[#38BDF8]" />
                Preferred translation language
              </span>
              <select
                aria-label="Preferred translation language"
                value={targetLanguage}
                onChange={(event) => handleLanguageChange(event.target.value)}
                className="w-full rounded-lg border border-[#263449] bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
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

            {/* Default Reading Theme */}
            <div className="space-y-1.5 text-sm">
              <span className="block font-medium text-slate-200">
                Default reading theme
              </span>
              <div
                role="group"
                aria-label="Default reading theme"
                className="inline-flex w-full rounded-lg border border-[#263449] bg-[#0B0F19] p-1"
              >
                {THEME_KEYS.map((themeKey) => (
                  <button
                    key={themeKey}
                    type="button"
                    aria-pressed={readerPrefs.theme === themeKey}
                    onClick={() =>
                      updateReaderPrefs({ ...readerPrefs, theme: themeKey })
                    }
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      readerPrefs.theme === themeKey
                        ? 'bg-[#38BDF8] text-[#0B0F19]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {READER_THEME_STYLES[themeKey].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Default Font Size */}
            <div className="space-y-1.5 text-sm">
              <span className="block font-medium text-slate-200">
                Default font size
              </span>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#263449] bg-[#0B0F19]">
                  <button
                    type="button"
                    onClick={() =>
                      updateReaderPrefs({
                        ...readerPrefs,
                        fontSize: Math.max(
                          MIN_FONT_SIZE,
                          readerPrefs.fontSize - FONT_SIZE_STEP,
                        ),
                      })
                    }
                    disabled={readerPrefs.fontSize <= MIN_FONT_SIZE}
                    aria-label="Decrease default font size"
                    className="px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#263449] disabled:opacity-40"
                  >
                    A-
                  </button>
                  <span className="border-x border-[#263449] px-3 py-1.5 font-mono text-xs text-white">
                    {readerPrefs.fontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateReaderPrefs({
                        ...readerPrefs,
                        fontSize: Math.min(
                          MAX_FONT_SIZE,
                          readerPrefs.fontSize + FONT_SIZE_STEP,
                        ),
                      })
                    }
                    disabled={readerPrefs.fontSize >= MAX_FONT_SIZE}
                    aria-label="Increase default font size"
                    className="px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#263449] disabled:opacity-40"
                  >
                    A+
                  </button>
                </div>

                {readerPrefs.fontSize !== DEFAULT_FONT_SIZE && (
                  <button
                    type="button"
                    onClick={() =>
                      updateReaderPrefs({
                        ...readerPrefs,
                        fontSize: DEFAULT_FONT_SIZE,
                      })
                    }
                    className="text-xs text-[#38BDF8] hover:text-sky-300"
                  >
                    Reset ({DEFAULT_FONT_SIZE}px)
                  </button>
                )}
              </div>
            </div>

            {/* Reading Line Height */}
            <label className="space-y-1.5 text-sm">
              <span className="block font-medium text-slate-200">
                Reading line height (TXT)
              </span>
              <select
                aria-label="Reading line height"
                value={readerPrefs.lineHeight}
                onChange={(event) =>
                  updateReaderPrefs({
                    ...readerPrefs,
                    lineHeight: Number(event.target.value),
                  })
                }
                className="w-full rounded-lg border border-[#263449] bg-[#0B0F19] px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
              >
                {LINE_HEIGHT_OPTIONS.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    className="bg-[#182235]"
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* Dictionary & Pronunciation Preferences */}
        <section className="space-y-5 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div className="flex items-center gap-2.5 border-b border-[#263449] pb-3">
            <Volume2 className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-white">
              Dictionary & Pronunciation
            </h2>
          </div>

          <div className="space-y-4">
            {/* Auto-play Toggle */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-200">
                  Auto-play pronunciation
                </p>
                <p className="text-xs text-slate-400">
                  Automatically play word audio when a dictionary entry opens.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={dictPrefs.autoPlayPronunciation}
                aria-label="Auto-play pronunciation"
                onClick={() =>
                  updateDictPrefs({
                    ...dictPrefs,
                    autoPlayPronunciation: !dictPrefs.autoPlayPronunciation,
                  })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                  dictPrefs.autoPlayPronunciation
                    ? 'border-[#38BDF8] bg-[#38BDF8]'
                    : 'border-[#263449] bg-[#0B0F19]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    dictPrefs.autoPlayPronunciation
                      ? 'translate-x-6'
                      : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Speech Rate Slider */}
            <label className="block space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-200">Speech rate</span>
                <span className="font-mono text-xs text-[#38BDF8]">
                  {dictPrefs.speechRate.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                aria-label="Speech rate"
                min={MIN_SPEECH_RATE}
                max={MAX_SPEECH_RATE}
                step={0.1}
                value={dictPrefs.speechRate}
                onChange={(event) =>
                  updateDictPrefs({
                    ...dictPrefs,
                    speechRate: Number(event.target.value),
                  })
                }
                className="w-full accent-[#38BDF8]"
              />
            </label>

            {/* Preferred Voice */}
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-200">
                Preferred fallback voice
              </span>
              {hasSpeechSupport ? (
                <select
                  aria-label="Preferred speech voice"
                  value={dictPrefs.preferredVoiceUri}
                  onChange={(event) =>
                    updateDictPrefs({
                      ...dictPrefs,
                      preferredVoiceUri: event.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#263449] bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#38BDF8]"
                >
                  <option value="" className="bg-[#182235]">
                    System default (English)
                  </option>
                  {voices.map((voice) => (
                    <option
                      key={voice.voiceURI}
                      value={voice.voiceURI}
                      className="bg-[#182235]"
                    >
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-slate-400">
                  Browser speech synthesis voices are not available on this
                  device.
                </p>
              )}
            </label>
          </div>
        </section>

        {/* Streak Notifications Toggle */}
        <section className="flex items-center justify-between gap-4 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F97316]/15 text-[#F97316]">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Streak notifications
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Show an in-app reminder banner when fewer than 6 hours remain
                until midnight and today&apos;s reading goal is incomplete.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={streakNotifications}
            aria-label="Streak notifications"
            data-testid="streak-notifications-toggle"
            onClick={handleToggleNotifications}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              streakNotifications
                ? 'border-[#38BDF8] bg-[#38BDF8]'
                : 'border-[#263449] bg-[#0B0F19]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                streakNotifications ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </section>

        {/* Export & Import Vocabulary Backup */}
        <section className="space-y-4 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div>
            <h2 className="text-base font-semibold text-white">
              Vocabulary Backup (JSON)
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Export your saved words and notes to a JSON file, or restore a
              previous backup (duplicates are skipped automatically).
            </p>
          </div>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleImportVocabulary(event)}
            className="hidden"
            aria-label="Import vocabulary JSON file"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleExportVocabulary()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B0F19] transition-colors hover:bg-sky-300"
            >
              <Download className="h-4 w-4" />
              Export Vocabulary (JSON)
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#263449] bg-[#0B0F19] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white"
            >
              <Upload className="h-4 w-4 text-[#38BDF8]" />
              Import Backup (JSON)
            </button>
          </div>

          {backupMessage && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                backupMessage.kind === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {backupMessage.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{backupMessage.text}</span>
            </div>
          )}
        </section>

        {/* Danger Zone — Clear Data */}
        <section className="space-y-4 rounded-xl border border-rose-500/30 bg-[#182235] p-5">
          <div>
            <h2 className="text-base font-semibold text-white">
              Manage Local Data
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Permanently remove stored data from IndexedDB on this device.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setClearTarget('vocabulary')}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Saved Vocabulary
            </button>

            <button
              type="button"
              onClick={() => setClearTarget('stats')}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Reading Stats
            </button>

            <button
              type="button"
              onClick={() => setClearTarget('library')}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Entire Library
            </button>
          </div>

          {clearNotice && (
            <p role="status" className="text-xs text-emerald-300">
              {clearNotice}
            </p>
          )}
        </section>

        {/* Privacy Section */}
        <section className="flex items-start gap-3.5 rounded-xl border border-[#263449] bg-[#182235] p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">Privacy</h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Your books, reading positions, vocabulary vault, personal notes,
              reading statistics, and streak history stay locally on your device
              in IndexedDB and localStorage—nothing is uploaded to a personal
              server.
            </p>
            <p className="text-xs leading-relaxed text-slate-400">
              When you select a word for lookup, that word is sent to{' '}
              <strong className="text-slate-200">dictionaryapi.dev</strong> for
              English definitions and pronunciation audio. When a non-English
              target language is selected, the selected word and its first
              English meaning are sent to{' '}
              <strong className="text-slate-200">MyMemory</strong> for
              translation.
            </p>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={clearTarget !== null}
        title={clearTarget ? clearDialogDetails[clearTarget].title : ''}
        message={clearTarget ? clearDialogDetails[clearTarget].message : ''}
        confirmLabel={
          clearTarget ? clearDialogDetails[clearTarget].confirmLabel : 'Confirm'
        }
        onConfirm={() => void handleConfirmClear()}
        onCancel={() => setClearTarget(null)}
      />
    </div>
  )
}
