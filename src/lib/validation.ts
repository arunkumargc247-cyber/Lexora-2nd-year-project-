import type { BookFormat } from '../types/book'

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB

const ALLOWED_MIME_TYPES: Record<BookFormat, readonly string[]> = {
  pdf: ['', 'application/pdf', 'application/x-pdf'],
  epub: ['', 'application/epub+zip', 'application/zip', 'application/octet-stream'],
  txt: ['', 'text/plain', 'application/octet-stream'],
}

export function detectBookFormat(file: File): BookFormat | null {
  const parts = file.name.toLowerCase().split('.')
  if (parts.length < 2) {
    return null
  }

  const ext = parts[parts.length - 1]
  if (ext !== 'pdf' && ext !== 'epub' && ext !== 'txt') {
    return null
  }

  const mime = file.type.toLowerCase()
  if (!ALLOWED_MIME_TYPES[ext].includes(mime)) {
    return null
  }

  return ext
}

export async function computeContentHash(blob: Blob): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buffer = await blob.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  }

  return `fallback-${blob.size}-${blob.type}`
}

export function parseTitleAndAuthor(fileName: string): {
  title: string
  author: string
} {
  const baseName = fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim()
  const parts = baseName.split(/\s+-\s+/)

  if (parts.length >= 2) {
    const title = parts[0].trim()
    const author = parts.slice(1).join(' - ').trim()
    if (title && author) {
      return { title, author }
    }
  }

  return {
    title: baseName || 'Untitled Book',
    author: 'Local Upload',
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
