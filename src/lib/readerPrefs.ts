export type ReaderTheme = 'dark' | 'sepia' | 'light'

export interface ReaderPreferences {
  theme: ReaderTheme
  fontSize: number
  lineHeight: number
}

export const MIN_FONT_SIZE = 14
export const MAX_FONT_SIZE = 28
export const FONT_SIZE_STEP = 2
export const DEFAULT_FONT_SIZE = 18

export const LINE_HEIGHT_OPTIONS = [
  { value: 1.5, label: '1.5' },
  { value: 1.75, label: '1.75' },
  { value: 2.0, label: '2.0' },
] as const

export const READER_THEME_STYLES: Record<
  ReaderTheme,
  {
    label: string
    surfaceClass: string
    mutedClass: string
    dividerClass: string
  }
> = {
  dark: {
    label: 'Dark',
    surfaceClass: 'bg-[#0B0F19] text-slate-200',
    mutedClass: 'text-slate-400',
    dividerClass: 'border-[#263449]',
  },
  sepia: {
    label: 'Sepia',
    surfaceClass: 'bg-[#F4ECD8] text-[#3E2723]',
    mutedClass: 'text-[#6D4C41]',
    dividerClass: 'border-[#DFD2B5]',
  },
  light: {
    label: 'Light',
    surfaceClass: 'bg-[#FFFFFF] text-slate-900',
    mutedClass: 'text-slate-500',
    dividerClass: 'border-slate-200',
  },
}

const STORAGE_KEY = 'lexora_reader_prefs_v1'

const DEFAULT_PREFS: ReaderPreferences = {
  theme: 'dark',
  fontSize: DEFAULT_FONT_SIZE,
  lineHeight: 1.75,
}

export function loadReaderPreferences(): ReaderPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PREFS

    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>
    const theme: ReaderTheme =
      parsed.theme === 'dark' ||
      parsed.theme === 'sepia' ||
      parsed.theme === 'light'
        ? parsed.theme
        : DEFAULT_PREFS.theme

    const fontSize =
      typeof parsed.fontSize === 'number' &&
      parsed.fontSize >= MIN_FONT_SIZE &&
      parsed.fontSize <= MAX_FONT_SIZE
        ? parsed.fontSize
        : DEFAULT_PREFS.fontSize

    const validLineHeight = LINE_HEIGHT_OPTIONS.some(
      (opt) => opt.value === parsed.lineHeight,
    )
    const lineHeight =
      validLineHeight && typeof parsed.lineHeight === 'number'
        ? parsed.lineHeight
        : DEFAULT_PREFS.lineHeight

    return { theme, fontSize, lineHeight }
  } catch {
    return DEFAULT_PREFS
  }
}

export function saveReaderPreferences(prefs: ReaderPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
