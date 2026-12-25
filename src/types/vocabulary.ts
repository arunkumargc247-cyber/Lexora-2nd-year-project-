export type ReviewStatus = 'new' | 'learning' | 'known'

export interface VocabularyEntry {
  id: string
  word: string
  wordKey: string
  phonetic?: string
  englishDefinition: string
  partOfSpeech: string
  wordTranslation?: string
  meaningTranslation?: string
  targetLanguage: string
  synonyms: string[]
  antonyms: string[]
  exampleSentence?: string
  contextSentence: string
  bookId: string
  bookTitle: string
  location: string
  dateSaved: number
  reviewStatus: ReviewStatus
  reviewCount: number
  lastReviewedAt: number | null
  notes: string
}

export interface SaveVocabularyInput {
  word: string
  phonetic?: string
  englishDefinition: string
  partOfSpeech: string
  wordTranslation?: string
  meaningTranslation?: string
  targetLanguage: string
  synonyms: string[]
  antonyms: string[]
  exampleSentence?: string
  contextSentence: string
  bookId: string
  bookTitle: string
  location: string
}
