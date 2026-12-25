import localforage from 'localforage'
import sampleStoryText from '../assets/the-story-of-an-hour.txt?raw'
import type { BookMetadata, UploadBatchResult, UploadIssue } from '../types/book'
import {
  computeContentHash,
  detectBookFormat,
  MAX_FILE_SIZE_BYTES,
  parseTitleAndAuthor,
} from './validation'

const metaStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'books_meta',
})

const fileStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'books_files',
})

const appStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'app_state',
})

const epubLocationsStore = localforage.createInstance({
  name: 'lexora',
  storeName: 'epub_locations',
})

const SAMPLE_SEEDED_KEY = 'sampleSeededV1'

let seedPromise: Promise<void> | null = null

export async function listBooks(): Promise<BookMetadata[]> {
  const books: BookMetadata[] = []
  await metaStore.iterate<BookMetadata, void>((value) => {
    books.push(value)
  })
  return books.sort((a, b) => b.addedAt - a.addedAt)
}

export async function getBookMetadata(id: string): Promise<BookMetadata | null> {
  return metaStore.getItem<BookMetadata>(id)
}

export async function getBookFile(id: string): Promise<Blob | null> {
  return fileStore.getItem<Blob>(id)
}

export async function markBookOpened(id: string): Promise<BookMetadata | null> {
  const existing = await metaStore.getItem<BookMetadata>(id)
  if (!existing) return null

  const updated: BookMetadata = {
    ...existing,
    lastOpenedAt: Date.now(),
  }
  await metaStore.setItem(id, updated)
  return updated
}

export async function updateBookProgress(
  id: string,
  progress: number,
  scrollRatio: number,
): Promise<BookMetadata | null> {
  const existing = await metaStore.getItem<BookMetadata>(id)
  if (!existing) return null

  const clampedProgress = Math.min(100, Math.max(0, Math.round(progress)))
  const clampedRatio = Math.min(1, Math.max(0, scrollRatio))

  const updated: BookMetadata = {
    ...existing,
    progress: clampedProgress,
    scrollRatio: clampedRatio,
    lastOpenedAt: Date.now(),
  }
  await metaStore.setItem(id, updated)
  return updated
}

export async function updatePdfProgress(
  id: string,
  page: number,
  numPages: number,
  zoom: number,
  fitToWidth: boolean,
): Promise<BookMetadata | null> {
  const existing = await metaStore.getItem<BookMetadata>(id)
  if (!existing) return null

  const safePage = Math.max(1, Math.min(numPages || 1, Math.round(page)))
  const progress =
    numPages > 0 ? Math.min(100, Math.max(0, Math.round((safePage / numPages) * 100))) : 0

  const updated: BookMetadata = {
    ...existing,
    pdfPage: safePage,
    pdfZoom: Number(zoom.toFixed(3)),
    pdfFitToWidth: fitToWidth,
    progress,
    lastOpenedAt: Date.now(),
  }
  await metaStore.setItem(id, updated)
  return updated
}

export async function getEpubLocations(id: string): Promise<string | null> {
  return epubLocationsStore.getItem<string>(id)
}

export async function saveEpubLocations(
  id: string,
  locationsJson: string,
): Promise<void> {
  await epubLocationsStore.setItem(id, locationsJson)
}

export async function updateEpubProgress(
  id: string,
  cfi: string,
  progress: number,
): Promise<BookMetadata | null> {
  const existing = await metaStore.getItem<BookMetadata>(id)
  if (!existing) return null

  const clampedProgress = Math.min(100, Math.max(0, Math.round(progress)))
  const updated: BookMetadata = {
    ...existing,
    epubCfi: cfi,
    progress: clampedProgress,
    lastOpenedAt: Date.now(),
  }
  await metaStore.setItem(id, updated)
  return updated
}

export async function deleteBook(id: string): Promise<void> {
  await Promise.all([
    metaStore.removeItem(id),
    fileStore.removeItem(id),
    epubLocationsStore.removeItem(id),
  ])
}

export async function clearEntireLibrary(): Promise<void> {
  await Promise.all([
    metaStore.clear(),
    fileStore.clear(),
    epubLocationsStore.clear(),
    appStore.setItem(SAMPLE_SEEDED_KEY, true),
  ])
}

export async function restoreSampleBook(): Promise<BookMetadata | null> {
  const blob = new Blob([sampleStoryText], { type: 'text/plain;charset=utf-8' })
  const contentHash = await computeContentHash(blob)

  const existing = await listBooks()
  const duplicate = existing.find((book) => book.contentHash === contentHash)
  if (duplicate) {
    return duplicate
  }

  const id = crypto.randomUUID()
  const metadata: BookMetadata = {
    id,
    title: 'The Story of an Hour',
    author: 'Kate Chopin',
    format: 'txt',
    fileName: 'the-story-of-an-hour.txt',
    fileSize: blob.size,
    contentHash,
    addedAt: Date.now(),
    lastOpenedAt: null,
    progress: 0,
    readingTimeMinutes: 0,
    isSample: true,
  }

  await fileStore.setItem(id, blob)
  await metaStore.setItem(id, metadata)
  return metadata
}

export function ensureSampleBookSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const alreadySeeded = await appStore.getItem<boolean>(SAMPLE_SEEDED_KEY)
      if (alreadySeeded) {
        return
      }
      await restoreSampleBook()
      await appStore.setItem(SAMPLE_SEEDED_KEY, true)
    })().finally(() => {
      seedPromise = null
    })
  }
  return seedPromise
}

export async function importBookFiles(
  fileList: FileList | File[],
): Promise<UploadBatchResult> {
  const files = Array.from(fileList)
  const existingBooks = await listBooks()
  const knownHashes = new Set(existingBooks.map((book) => book.contentHash))

  const added: BookMetadata[] = []
  const issues: UploadIssue[] = []

  for (const file of files) {
    const format = detectBookFormat(file)
    if (!format) {
      issues.push({
        fileName: file.name,
        reason: 'Unsupported file type. Only PDF, EPUB, and TXT files are allowed.',
      })
      continue
    }

    if (file.size === 0) {
      issues.push({
        fileName: file.name,
        reason: 'File is empty (0 bytes) and cannot be imported.',
      })
      continue
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      issues.push({
        fileName: file.name,
        reason: 'File exceeds the 50 MB size limit.',
      })
      continue
    }

    if (format === 'txt') {
      const textContent = await file.text()
      if (textContent.trim().length === 0) {
        issues.push({
          fileName: file.name,
          reason: 'Text file contains no readable text.',
        })
        continue
      }
    }

    const contentHash = await computeContentHash(file)
    if (knownHashes.has(contentHash)) {
      issues.push({
        fileName: file.name,
        reason: 'Duplicate file detected — this book is already in your library.',
      })
      continue
    }

    const { title, author } = parseTitleAndAuthor(file.name)
    const id = crypto.randomUUID()
    const metadata: BookMetadata = {
      id,
      title,
      author,
      format,
      fileName: file.name,
      fileSize: file.size,
      contentHash,
      addedAt: Date.now(),
      lastOpenedAt: null,
      progress: 0,
      readingTimeMinutes: 0,
    }

    const blob = new Blob([await file.arrayBuffer()], {
      type: file.type || 'application/octet-stream',
    })

    await fileStore.setItem(id, blob)
    await metaStore.setItem(id, metadata)
    knownHashes.add(contentHash)
    added.push(metadata)
  }

  return { added, issues }
}
