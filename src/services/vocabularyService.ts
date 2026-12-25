import localforage from 'localforage'
import type {
  ReviewStatus,
  SaveVocabularyInput,
  VocabularyEntry,
} from '../types/vocabulary'
import { addWordToStreak } from './streakStorage'

const vocabularyStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'vocabulary',
})

export function normalizeWordKey(word: string): string {
  return word.trim().toLowerCase()
}

export async function listWords(): Promise<VocabularyEntry[]> {
  const entries: VocabularyEntry[] = []
  await vocabularyStore.iterate<VocabularyEntry, void>((value) => {
    entries.push(value)
  })
  return entries.sort((a, b) => b.dateSaved - a.dateSaved)
}

export async function getVocabularyCount(): Promise<number> {
  return vocabularyStore.length()
}

export async function findSavedWord(
  bookId: string,
  word: string,
): Promise<VocabularyEntry | null> {
  const key = normalizeWordKey(word)
  if (!key) return null

  let found: VocabularyEntry | null = null
  await vocabularyStore.iterate<VocabularyEntry, void>((value) => {
    if (value.bookId === bookId && value.wordKey === key) {
      found = value
      return
    }
  })
  return found
}

export async function saveWord(
  input: SaveVocabularyInput,
): Promise<{ entry: VocabularyEntry; duplicate: boolean }> {
  const existing = await findSavedWord(input.bookId, input.word)
  if (existing) {
    return { entry: existing, duplicate: true }
  }

  const wordKey = normalizeWordKey(input.word)
  const entry: VocabularyEntry = {
    id: crypto.randomUUID(),
    word: input.word.trim(),
    wordKey,
    phonetic: input.phonetic,
    englishDefinition: input.englishDefinition,
    partOfSpeech: input.partOfSpeech,
    wordTranslation: input.wordTranslation,
    meaningTranslation: input.meaningTranslation,
    targetLanguage: input.targetLanguage,
    synonyms: input.synonyms,
    antonyms: input.antonyms,
    exampleSentence: input.exampleSentence,
    contextSentence: input.contextSentence,
    bookId: input.bookId,
    bookTitle: input.bookTitle,
    location: input.location,
    dateSaved: Date.now(),
    reviewStatus: 'new',
    reviewCount: 0,
    lastReviewedAt: null,
    notes: '',
  }

  await vocabularyStore.setItem(entry.id, entry)
  void addWordToStreak(entry.word)
  return { entry, duplicate: false }
}

export async function updateWordNotes(
  id: string,
  notes: string,
): Promise<VocabularyEntry | null> {
  const existing = await vocabularyStore.getItem<VocabularyEntry>(id)
  if (!existing) return null

  const updated: VocabularyEntry = {
    ...existing,
    notes,
  }
  await vocabularyStore.setItem(id, updated)
  return updated
}

export async function recordReview(
  id: string,
  status: Extract<ReviewStatus, 'learning' | 'known'>,
): Promise<VocabularyEntry | null> {
  const existing = await vocabularyStore.getItem<VocabularyEntry>(id)
  if (!existing) return null

  const updated: VocabularyEntry = {
    ...existing,
    reviewStatus: status,
    reviewCount: existing.reviewCount + 1,
    lastReviewedAt: Date.now(),
  }
  await vocabularyStore.setItem(id, updated)
  return updated
}

export async function deleteWord(id: string): Promise<void> {
  await vocabularyStore.removeItem(id)
}

export async function clearAllVocabulary(): Promise<void> {
  await vocabularyStore.clear()
}

export async function importVocabularyEntries(
  entries: VocabularyEntry[],
): Promise<{ added: number; skipped: number }> {
  const existing = await listWords()
  const existingKeys = new Set(
    existing.map((item) => `${item.bookId}::${item.wordKey}`),
  )

  let added = 0
  let skipped = 0

  for (const raw of entries) {
    const word = raw.word.trim()
    const wordKey = normalizeWordKey(word)
    const compositeKey = `${raw.bookId}::${wordKey}`

    if (!wordKey || existingKeys.has(compositeKey)) {
      skipped += 1
      continue
    }

    const entry: VocabularyEntry = {
      ...raw,
      id: crypto.randomUUID(),
      word,
      wordKey,
    }
    await vocabularyStore.setItem(entry.id, entry)
    existingKeys.add(compositeKey)
    added += 1
  }

  return { added, skipped }
}
