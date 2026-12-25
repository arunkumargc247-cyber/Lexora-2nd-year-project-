export type TranslationResult =
  | { status: 'found'; translatedText: string; fromCache: boolean }
  | { status: 'no_translation'; reason: 'empty' | 'unchanged'; fromCache: boolean }
  | {
      status: 'error'
      kind: 'timeout' | 'rate_limit' | 'network' | 'other'
      message: string
    }
  | { status: 'cancelled' }

interface MyMemoryResponse {
  responseStatus?: number | string
  responseDetails?: string
  responseData?: {
    translatedText?: string
  }
}

const MYMEMORY_API_BASE = 'https://api.mymemory.translated.net/get'
const REQUEST_TIMEOUT_MS = 8000
const CACHE_STORAGE_KEY = 'lexora_translation_cache_v1'
const MAX_LOCAL_CACHE_ENTRIES = 300

type CachedTranslationResult = Extract<
  TranslationResult,
  { status: 'found' | 'no_translation' }
>

const memoryCache = new Map<string, CachedTranslationResult>()
let localStorageHydrated = false

interface InFlightEntry {
  promise: Promise<TranslationResult>
  controller: AbortController
  subscribers: number
  timedOut: boolean
}

const inFlightRequests = new Map<string, InFlightEntry>()

function makeCacheKey(text: string, targetLang: string): string {
  return `${targetLang}::${text.trim().toLowerCase()}`
}

function hydrateLocalStorageCache(): void {
  if (localStorageHydrated || typeof window === 'undefined') return
  localStorageHydrated = true
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Record<string, TranslationResult>
    if (!parsed || typeof parsed !== 'object') return

    for (const [key, value] of Object.entries(parsed)) {
      if (
        value &&
        (value.status === 'found' || value.status === 'no_translation')
      ) {
        memoryCache.set(key, { ...value, fromCache: true })
      }
    }
  } catch {
    // Ignore corrupted cache entries
  }
}

function persistCacheEntry(key: string, value: TranslationResult): void {
  if (value.status !== 'found' && value.status !== 'no_translation') return
  memoryCache.set(key, { ...value, fromCache: true })

  if (typeof window === 'undefined') return
  try {
    const serialized: Record<string, TranslationResult> = {}
    const entries = Array.from(memoryCache.entries()).slice(
      -MAX_LOCAL_CACHE_ENTRIES,
    )
    for (const [k, v] of entries) {
      if (v.status === 'found' || v.status === 'no_translation') {
        serialized[k] = v
      }
    }
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(serialized))
  } catch {
    // Ignore quota errors
  }
}

function isMyMemoryErrorText(text: string): 'rate_limit' | 'error' | null {
  const upper = text.toUpperCase()
  if (
    upper.includes('MYMEMORY WARNING') ||
    upper.includes('ALL AVAILABLE FREE TRANSLATIONS') ||
    upper.includes('DAILY LIMIT')
  ) {
    return 'rate_limit'
  }
  if (
    upper.includes('INVALID LANGUAGE PAIR') ||
    upper.includes('NO QUERY SPECIFIED') ||
    upper.includes('PLEASE SELECT TWO DISTINCT LANGUAGES')
  ) {
    return 'error'
  }
  return null
}

function decodeHtmlEntities(input: string): string {
  if (!input.includes('&')) return input
  try {
    const doc = new DOMParser().parseFromString(input, 'text/html')
    return doc.documentElement.textContent ?? input
  } catch {
    return input
  }
}

export async function translateText(
  rawText: string,
  targetLang: string,
  options?: { signal?: AbortSignal },
): Promise<TranslationResult> {
  const text = rawText.trim()
  if (!text || targetLang === 'en') {
    return { status: 'no_translation', reason: 'empty', fromCache: false }
  }

  if (options?.signal?.aborted) {
    return { status: 'cancelled' }
  }

  hydrateLocalStorageCache()
  const key = makeCacheKey(text, targetLang)

  const cached = memoryCache.get(key)
  if (cached) {
    return { ...cached, fromCache: true }
  }

  let inFlight = inFlightRequests.get(key)

  if (!inFlight) {
    const controller = new AbortController()
    const entry: InFlightEntry = {
      controller,
      subscribers: 0,
      timedOut: false,
      promise: Promise.resolve({ status: 'cancelled' }),
    }

    entry.promise = (async (): Promise<TranslationResult> => {
      const timeoutId = window.setTimeout(() => {
        entry.timedOut = true
        controller.abort()
      }, REQUEST_TIMEOUT_MS)

      try {
        const url = `${MYMEMORY_API_BASE}?q=${encodeURIComponent(text)}&langpair=en|${encodeURIComponent(targetLang)}`
        const response = await fetch(url, { signal: controller.signal })

        if (response.status === 429) {
          return {
            status: 'error',
            kind: 'rate_limit',
            message:
              'Daily MyMemory translation limit reached. Please try again later.',
          }
        }

        if (!response.ok) {
          return {
            status: 'error',
            kind: 'other',
            message: `Translation service returned status ${response.status}.`,
          }
        }

        const data = (await response.json()) as MyMemoryResponse
        const responseStatus = Number(data.responseStatus ?? 200)

        if (responseStatus === 429) {
          return {
            status: 'error',
            kind: 'rate_limit',
            message:
              'Daily MyMemory translation limit reached. Please try again later.',
          }
        }

        const rawTranslated = data.responseData?.translatedText ?? ''
        const cleaned = decodeHtmlEntities(rawTranslated).trim()

        const warningKind = isMyMemoryErrorText(cleaned)
        if (warningKind === 'rate_limit') {
          return {
            status: 'error',
            kind: 'rate_limit',
            message:
              'Daily MyMemory translation limit reached. Please try again later.',
          }
        }
        if (warningKind === 'error' || responseStatus >= 400) {
          return {
            status: 'error',
            kind: 'other',
            message:
              data.responseDetails?.trim() ||
              'Translation failed for the requested text.',
          }
        }

        if (!cleaned) {
          const noRes: TranslationResult = {
            status: 'no_translation',
            reason: 'empty',
            fromCache: false,
          }
          persistCacheEntry(key, noRes)
          return noRes
        }

        if (cleaned.toLowerCase() === text.toLowerCase()) {
          const unchanged: TranslationResult = {
            status: 'no_translation',
            reason: 'unchanged',
            fromCache: false,
          }
          persistCacheEntry(key, unchanged)
          return unchanged
        }

        const found: TranslationResult = {
          status: 'found',
          translatedText: cleaned,
          fromCache: false,
        }
        persistCacheEntry(key, found)
        return found
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (entry.timedOut) {
            return {
              status: 'error',
              kind: 'timeout',
              message: 'Translation request timed out after 8 seconds.',
            }
          }
          return { status: 'cancelled' }
        }
        return {
          status: 'error',
          kind: 'network',
          message:
            'Unable to reach MyMemory translation service. Check your internet connection.',
        }
      } finally {
        window.clearTimeout(timeoutId)
        inFlightRequests.delete(key)
      }
    })()

    inFlight = entry
    inFlightRequests.set(key, inFlight)
  }

  inFlight.subscribers += 1

  const callerSignal = options?.signal
  if (!callerSignal) {
    return inFlight.promise
  }

  return new Promise<TranslationResult>((resolve) => {
    let settled = false

    const onCallerAbort = () => {
      if (settled) return
      settled = true
      inFlight.subscribers -= 1
      if (inFlight.subscribers <= 0) {
        inFlight.controller.abort()
        inFlightRequests.delete(key)
      }
      resolve({ status: 'cancelled' })
    }

    callerSignal.addEventListener('abort', onCallerAbort, { once: true })

    void inFlight.promise.then((result) => {
      callerSignal.removeEventListener('abort', onCallerAbort)
      if (!settled) {
        settled = true
        resolve(result)
      }
    })
  })
}

export function clearTranslationCache(): void {
  memoryCache.clear()
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(CACHE_STORAGE_KEY)
  }
}
