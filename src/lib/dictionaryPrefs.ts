export interface DictionaryPreferences {
  autoPlayPronunciation: boolean
  speechRate: number
  preferredVoiceUri: string
}

export const MIN_SPEECH_RATE = 0.6
export const MAX_SPEECH_RATE = 1.5

const STORAGE_KEY = 'lexora_dictionary_prefs_v1'

const DEFAULT_PREFS: DictionaryPreferences = {
  autoPlayPronunciation: false,
  speechRate: 1.0,
  preferredVoiceUri: '',
}

export function loadDictionaryPreferences(): DictionaryPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PREFS

    const parsed = JSON.parse(raw) as Partial<DictionaryPreferences>
    const autoPlayPronunciation = Boolean(parsed.autoPlayPronunciation)
    const speechRate =
      typeof parsed.speechRate === 'number' &&
      parsed.speechRate >= MIN_SPEECH_RATE &&
      parsed.speechRate <= MAX_SPEECH_RATE
        ? Number(parsed.speechRate.toFixed(1))
        : DEFAULT_PREFS.speechRate
    const preferredVoiceUri =
      typeof parsed.preferredVoiceUri === 'string'
        ? parsed.preferredVoiceUri
        : ''

    return {
      autoPlayPronunciation,
      speechRate,
      preferredVoiceUri,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function saveDictionaryPreferences(prefs: DictionaryPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage errors
  }
}
