import { AlignJustify, ArrowLeft, Languages } from 'lucide-react'
import { useState, type ReactNode, type RefObject } from 'react'
import { SUPPORTED_LANGUAGES } from '../lib/languages'
import {
  FONT_SIZE_STEP,
  LINE_HEIGHT_OPTIONS,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  READER_THEME_STYLES,
  type ReaderPreferences,
  type ReaderTheme,
} from '../lib/readerPrefs'
import { StreakAlerts } from './StreakAlerts'
import { StreakBadge } from './StreakBadge'
import { StreakModal } from './StreakModal'

interface ReaderShellProps {
  title: string
  author?: string
  progress: number
  prefs: ReaderPreferences
  onChangePrefs: (next: ReaderPreferences) => void
  targetLanguage: string
  onChangeTargetLanguage: (code: string) => void
  onBack: () => void
  showFontSizeControls?: boolean
  showLineHeightControls?: boolean
  readerControls?: ReactNode
  readingAreaRef?: RefObject<HTMLElement | null>
  children: ReactNode
}

const THEME_KEYS: readonly ReaderTheme[] = ['dark', 'sepia', 'light']

export function ReaderShell({
  title,
  author,
  progress,
  prefs,
  onChangePrefs,
  targetLanguage,
  onChangeTargetLanguage,
  onBack,
  showFontSizeControls = true,
  showLineHeightControls = true,
  readerControls,
  readingAreaRef,
  children,
}: ReaderShellProps) {
  const themeStyle = READER_THEME_STYLES[prefs.theme]
  const [streakModalOpen, setStreakModalOpen] = useState(false)

  const decreaseFontSize = () => {
    onChangePrefs({
      ...prefs,
      fontSize: Math.max(MIN_FONT_SIZE, prefs.fontSize - FONT_SIZE_STEP),
    })
  }

  const increaseFontSize = () => {
    onChangePrefs({
      ...prefs,
      fontSize: Math.min(MAX_FONT_SIZE, prefs.fontSize + FONT_SIZE_STEP),
    })
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F19] text-slate-100">
      {/* Sticky Reader Toolbar — always stays in LEXORA dark theme */}
      <header className="sticky top-0 z-30 border-b border-[#263449] bg-[#0B0F19]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:gap-3 sm:px-6">
          {/* Left: Back + Title */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#263449] bg-[#182235] px-3 py-1.5 text-sm font-medium text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-white sm:text-base">
                {title}
              </h1>
              {author && (
                <p className="hidden truncate text-xs text-slate-400 sm:block">
                  {author}
                </p>
              )}
            </div>
          </div>

          {/* Right: Streak Badge + Progress + Format-Specific Controls + Theme */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <StreakBadge onClick={() => setStreakModalOpen(true)} />

            {/* Progress Pill */}
            <span
              aria-label="Reading progress"
              data-testid="reading-progress"
              className="rounded-md border border-[#263449] bg-[#182235] px-2.5 py-1 font-mono text-xs font-medium text-[#38BDF8]"
            >
              {progress}%
            </span>

            {readerControls}

            {showFontSizeControls && (
              <div
                role="group"
                aria-label="Font size controls"
                className="inline-flex items-center overflow-hidden rounded-lg border border-[#263449] bg-[#182235]"
              >
                <button
                  type="button"
                  onClick={decreaseFontSize}
                  disabled={prefs.fontSize <= MIN_FONT_SIZE}
                  aria-label="Decrease font size"
                  className="px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  A-
                </button>
                <span
                  data-testid="font-size-value"
                  className="border-x border-[#263449] px-2 py-1 font-mono text-xs text-slate-300"
                >
                  {prefs.fontSize}px
                </span>
                <button
                  type="button"
                  onClick={increaseFontSize}
                  disabled={prefs.fontSize >= MAX_FONT_SIZE}
                  aria-label="Increase font size"
                  className="px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#263449] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  A+
                </button>
              </div>
            )}

            {showLineHeightControls && (
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#263449] bg-[#182235] px-2.5 py-1 text-xs text-slate-200">
                <AlignJustify className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span className="sr-only">Line height</span>
                <select
                  aria-label="Line height"
                  value={prefs.lineHeight}
                  onChange={(event) =>
                    onChangePrefs({
                      ...prefs,
                      lineHeight: Number(event.target.value),
                    })
                  }
                  className="bg-transparent font-mono text-xs text-slate-100 outline-none"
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
            )}

            {/* Default Translation Language Selector */}
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#263449] bg-[#182235] px-2.5 py-1 text-xs text-slate-200">
              <Languages className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="sr-only">Translation language</span>
              <select
                aria-label="Default translation language"
                data-testid="toolbar-language-select"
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

            {/* Theme Selector (Reading Area Only) */}
            <div
              role="group"
              aria-label="Reading theme"
              className="inline-flex items-center rounded-lg border border-[#263449] bg-[#182235] p-0.5"
            >
              {THEME_KEYS.map((themeKey) => {
                const isSelected = prefs.theme === themeKey
                return (
                  <button
                    key={themeKey}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChangePrefs({ ...prefs, theme: themeKey })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'bg-[#38BDF8] text-[#0B0F19]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {READER_THEME_STYLES[themeKey].label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="h-0.5 w-full bg-[#182235]">
          <div
            className="h-full bg-[#38BDF8] transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      {/* Streak Alerts inside reader (ignored by word selection) */}
      <div
        data-lookup-ignore="true"
        className="mx-auto w-full max-w-6xl px-4 pt-3 empty:hidden sm:px-6"
      >
        <StreakAlerts />
      </div>

      {/* Reading Area — theme and Georgia font apply here only */}
      <main
        ref={readingAreaRef}
        data-testid="reading-area"
        data-theme={prefs.theme}
        className={`flex flex-1 flex-col transition-colors duration-200 ${themeStyle.surfaceClass}`}
        style={{
          fontFamily: showFontSizeControls
            ? 'Georgia, Cambria, "Times New Roman", serif'
            : undefined,
        }}
      >
        {children}
      </main>

      <StreakModal
        open={streakModalOpen}
        onClose={() => setStreakModalOpen(false)}
      />
    </div>
  )
}
