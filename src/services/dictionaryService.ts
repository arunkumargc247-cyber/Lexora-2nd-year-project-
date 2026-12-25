import type {
  DictionaryEntry,
  DictionaryLookupResult,
  DictionaryMeaning,
} from '../types/dictionary'

const DICTIONARY_API_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en'
const REQUEST_TIMEOUT_MS = 12000

interface ApiPhonetic {
  text?: string
  audio?: string
}

interface ApiDefinition {
  definition?: string
  example?: string
  synonyms?: string[]
  antonyms?: string[]
}

interface ApiMeaning {
  partOfSpeech?: string
  definitions?: ApiDefinition[]
  synonyms?: string[]
  antonyms?: string[]
}

interface ApiEntry {
  word?: string
  phonetic?: string
  phonetics?: ApiPhonetic[]
  meanings?: ApiMeaning[]
}

const memoryCache = new Map<string, DictionaryLookupResult>()
const inFlightRequests = new Map<string, Promise<DictionaryLookupResult>>()

function normalizeAudioUrl(raw?: string): string | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return trimmed
}

function uniqueStrings(items: string[], limit = 6): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const clean = item.trim()
    if (!clean || seen.has(clean.toLowerCase())) continue
    seen.add(clean.toLowerCase())
    out.push(clean)
    if (out.length >= limit) break
  }
  return out
}

function parseApiEntries(word: string, rawList: ApiEntry[]): DictionaryEntry {
  const primary = rawList[0] ?? {}

  let phonetic = primary.phonetic?.trim() || undefined
  let audioUrl: string | undefined

  for (const entry of rawList) {
    for (const item of entry.phonetics ?? []) {
      if (!phonetic && item.text?.trim()) {
        phonetic = item.text.trim()
      }
      if (!audioUrl) {
        audioUrl = normalizeAudioUrl(item.audio)
      }
      if (phonetic && audioUrl) break
    }
    if (phonetic && audioUrl) break
  }

  const meanings: DictionaryMeaning[] = []
  for (const entry of rawList) {
    for (const rawMeaning of entry.meanings ?? []) {
      const partOfSpeech = rawMeaning.partOfSpeech?.trim()
      if (!partOfSpeech) continue

      const allDefs = (rawMeaning.definitions ?? []).filter(
        (d): d is ApiDefinition & { definition: string } =>
          typeof d.definition === 'string' && d.definition.trim().length > 0,
      )
      if (allDefs.length === 0) continue

      const definitions = allDefs.slice(0, 3).map((d) => ({
        definition: d.definition.trim(),
        example: d.example?.trim() || undefined,
      }))

      const rawSynonyms = [
        ...(rawMeaning.synonyms ?? []),
        ...allDefs.flatMap((d) => d.synonyms ?? []),
      ]
      const rawAntonyms = [
        ...(rawMeaning.antonyms ?? []),
        ...allDefs.flatMap((d) => d.antonyms ?? []),
      ]

      meanings.push({
        partOfSpeech,
        definitions,
        synonyms: uniqueStrings(rawSynonyms),
        antonyms: uniqueStrings(rawAntonyms),
      })
    }
  }

  return {
    word: primary.word?.trim() || word,
    phonetic,
    audioUrl,
    meanings,
  }
}

function getBaseFormCandidates(word: string): string[] {
  const base = word.toLowerCase().replace(/’/g, "'").trim()
  const candidates: string[] = []
  const add = (candidate: string) => {
    const clean = candidate.trim()
    if (clean.length >= 2 && clean !== base && !candidates.includes(clean)) {
      candidates.push(clean)
    }
  }

  if (base.endsWith("'s") || base.endsWith("s'")) {
    add(base.slice(0, -2))
  }
  if (base.endsWith('ies') && base.length > 4) {
    add(`${base.slice(0, -3)}y`)
  }
  if (base.endsWith('es') && base.length > 3) {
    add(base.slice(0, -2))
  }
  if (base.endsWith('s') && !base.endsWith('ss') && base.length > 3) {
    add(base.slice(0, -1))
  }
  if (base.endsWith('ied') && base.length > 4) {
    add(`${base.slice(0, -3)}y`)
  }
  if (base.endsWith('ed') && base.length > 4) {
    add(base.slice(0, -2))
    add(base.slice(0, -1))
  }
  if (base.endsWith('ing') && base.length > 5) {
    const stem = base.slice(0, -3)
    add(stem)
    add(`${stem}e`)
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      add(stem.slice(0, -1))
    }
  }

  return candidates
}

async function fetchWordOnce(
  word: string,
): Promise<DictionaryLookupResult> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${DICTIONARY_API_BASE}/${encodeURIComponent(word)}`,
      { signal: controller.signal },
    )

    if (response.status === 404) {
      return { status: 'not_found', word }
    }

    if (!response.ok) {
      return {
        status: 'error',
        kind: 'other',
        message: `Dictionary service returned status ${response.status}. Please try again.`,
      }
    }

    const payload = (await response.json()) as unknown
    if (!Array.isArray(payload) || payload.length === 0) {
      return { status: 'not_found', word }
    }

    const entry = parseApiEntries(word, payload as ApiEntry[])
    if (entry.meanings.length === 0) {
      return { status: 'not_found', word }
    }

    return { status: 'found', entry }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        status: 'error',
        kind: 'timeout',
        message: 'Dictionary request timed out. Please try again.',
      }
    }
    return {
      status: 'error',
      kind: 'network',
      message: 'Unable to reach dictionaryapi.dev. Check your internet connection.',
    }
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export async function lookupWord(rawWord: string): Promise<DictionaryLookupResult> {
  const normalized = rawWord.toLowerCase().replace(/’/g, "'").trim()
  if (!normalized) {
    return { status: 'not_found', word: rawWord }
  }

  const cached = memoryCache.get(normalized)
  if (cached) {
    return cached
  }

  const existingPromise = inFlightRequests.get(normalized)
  if (existingPromise) {
    return existingPromise
  }

  const requestPromise = (async (): Promise<DictionaryLookupResult> => {
    const primaryResult = await fetchWordOnce(normalized)
    if (primaryResult.status === 'found' || primaryResult.status === 'error') {
      if (primaryResult.status === 'found') {
        memoryCache.set(normalized, primaryResult)
      }
      return primaryResult
    }

    // If primary form was 404, try simple lowercase morphological base forms
    for (const candidate of getBaseFormCandidates(normalized)) {
      const candidateCached = memoryCache.get(candidate)
      if (candidateCached?.status === 'found') {
        memoryCache.set(normalized, candidateCached)
        return candidateCached
      }
      const fallbackResult = await fetchWordOnce(candidate)
      if (fallbackResult.status === 'found') {
        memoryCache.set(candidate, fallbackResult)
        memoryCache.set(normalized, fallbackResult)
        return fallbackResult
      }
      if (fallbackResult.status === 'error') {
        return fallbackResult
      }
    }

    const notFound: DictionaryLookupResult = {
      status: 'not_found',
      word: normalized,
    }
    memoryCache.set(normalized, notFound)
    return notFound
  })().finally(() => {
    inFlightRequests.delete(normalized)
  })

  inFlightRequests.set(normalized, requestPromise)
  return requestPromise
}

export function clearDictionaryCache(): void {
  memoryCache.clear()
}
