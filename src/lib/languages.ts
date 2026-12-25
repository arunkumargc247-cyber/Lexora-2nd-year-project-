export interface LanguageOption {
  code: string
  label: string
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'Kannada' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ja', label: 'Japanese' },
] as const

export const DEFAULT_TARGET_LANGUAGE = 'en'

const STORAGE_KEY = 'lexora_target_language_v1'

export function getLanguageLabel(code: string): string {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === code)?.label ??
    code.toUpperCase()
  )
}

export function isValidLanguageCode(code: string): boolean {
  return SUPPORTED_LANGUAGES.some((lang) => lang.code === code)
}

export function loadTargetLanguage(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && isValidLanguageCode(saved)) {
      return saved
    }
    return DEFAULT_TARGET_LANGUAGE
  } catch {
    return DEFAULT_TARGET_LANGUAGE
  }
}

export function saveTargetLanguage(code: string): void {
  if (!isValidLanguageCode(code)) return
  try {
    window.localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
