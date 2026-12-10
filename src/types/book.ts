export type BookFormat = 'pdf' | 'epub' | 'txt'

export interface BookMetadata {
  id: string
  title: string
  author: string
  format: BookFormat
  fileName: string
  fileSize: number
  contentHash: string
  addedAt: number
  lastOpenedAt: number | null
  progress: number
  scrollRatio?: number
  pdfPage?: number
  pdfZoom?: number
  pdfFitToWidth?: boolean
  epubCfi?: string
  readingTimeMinutes: number
  isSample?: boolean
}

export interface TocItem {
  id: string
  href: string
  label: string
  subitems?: TocItem[]
}

export interface UploadIssue {
  fileName: string
  reason: string
}

export interface UploadBatchResult {
  added: BookMetadata[]
  issues: UploadIssue[]
}
