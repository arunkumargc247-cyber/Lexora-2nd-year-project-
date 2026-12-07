import { useCallback, useEffect, useState } from 'react'
import {
  deleteBook,
  ensureSampleBookSeeded,
  importBookFiles,
  listBooks,
  restoreSampleBook,
} from '../lib/storage'
import type { BookMetadata, UploadBatchResult } from '../types/book'

export function useLibrary() {
  const [books, setBooks] = useState<BookMetadata[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      await ensureSampleBookSeeded()
      const items = await listBooks()
      setBooks(items)
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load library from IndexedDB.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    ensureSampleBookSeeded()
      .then(() => listBooks())
      .then((items) => {
        if (active) {
          setBooks(items)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load library from IndexedDB.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const importFiles = useCallback(
    async (files: FileList | File[]): Promise<UploadBatchResult> => {
      const result = await importBookFiles(files)
      const items = await listBooks()
      setBooks(items)
      return result
    },
    [],
  )

  const removeBook = useCallback(async (id: string) => {
    await deleteBook(id)
    setBooks((prev) => prev.filter((book) => book.id !== id))
  }, [])

  const restoreSample = useCallback(async () => {
    await restoreSampleBook()
    const items = await listBooks()
    setBooks(items)
  }, [])

  return {
    books,
    loading,
    error,
    refresh,
    importFiles,
    removeBook,
    restoreSample,
  }
}
