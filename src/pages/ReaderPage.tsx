import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBookMetadata } from '../lib/storage'
import type { BookMetadata } from '../types/book'

export function ReaderPage() {
  const { id } = useParams<{ id: string }>()
  const [book, setBook] = useState<BookMetadata | null>(null)
  const [loading, setLoading] = useState(Boolean(id))

  useEffect(() => {
    if (!id) return

    let active = true
    getBookMetadata(id)
      .then((meta) => {
        if (active) setBook(meta)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [id])

  return (
    <section className="space-y-4">
      <Link
        to="/library"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#38BDF8] transition-colors hover:text-sky-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Library
      </Link>

      <div className="rounded-xl border border-[#263449] bg-[#182235] p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-white">
          {loading ? 'Reader' : book ? book.title : 'Reader'}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {loading
            ? 'Loading book details...'
            : book
              ? `${book.author} • ${book.format.toUpperCase()} — Reader view will be built in the next phase.`
              : 'Book reader placeholder.'}
        </p>
      </div>
    </section>
  )
}
