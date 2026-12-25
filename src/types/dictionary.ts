export interface DictionaryDefinition {
  definition: string
  example?: string
}

export interface DictionaryMeaning {
  partOfSpeech: string
  definitions: DictionaryDefinition[]
  synonyms: string[]
  antonyms: string[]
}

export interface DictionaryEntry {
  word: string
  phonetic?: string
  audioUrl?: string
  meanings: DictionaryMeaning[]
}

export type DictionaryLookupResult =
  | { status: 'found'; entry: DictionaryEntry }
  | { status: 'not_found'; word: string }
  | { status: 'error'; message: string; kind: 'network' | 'timeout' | 'other' }
