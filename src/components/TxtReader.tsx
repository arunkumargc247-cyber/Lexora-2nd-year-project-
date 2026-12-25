import { useEffect, useMemo, useRef } from 'react'
import { READER_THEME_STYLES, type ReaderTheme } from '../lib/readerPrefs'

interface TxtReaderProps {
  content: string
  fontSize: number
  lineHeight: number
  theme: ReaderTheme
  initialScrollRatio: number
  onProgressChange: (progress: number, scrollRatio: number) => void
}

function getScrollMetrics(): { progress: number; ratio: number } {
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  )
  if (maxScroll <= 0) {
    return { progress: 100, ratio: 1 }
  }
  const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll))
  return {
    progress: Math.round(ratio * 100),
    ratio,
  }
}

export function TxtReader({
  content,
  fontSize,
  lineHeight,
  theme,
  initialScrollRatio,
  onProgressChange,
}: TxtReaderProps) {
  const restoredRef = useRef(false)
  const onProgressChangeRef = useRef(onProgressChange)

  useEffect(() => {
    onProgressChangeRef.current = onProgressChange
  }, [onProgressChange])

  const paragraphs = useMemo(() => {
    const normalized = content.replace(/\r\n?/g, '\n')
    return normalized
      .split(/\n{2,}/)
      .map((block) => block.trimEnd())
      .filter((block) => block.length > 0)
  }, [content])

  const themeStyle = READER_THEME_STYLES[theme]

  // Restore saved scroll position once content is laid out
  useEffect(() => {
    restoredRef.current = false
    let raf1 = 0
    let raf2 = 0

    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        )

        if (initialScrollRatio > 0 && maxScroll > 0) {
          const targetTop = Math.round(initialScrollRatio * maxScroll)
          window.scrollTo({ top: targetTop, behavior: 'instant' as ScrollBehavior })
        }

        // Mark restoration complete on the next frame so the restore scroll isn't re-emitted as user scroll
        window.requestAnimationFrame(() => {
          restoredRef.current = true
          if (maxScroll <= 0) {
            onProgressChangeRef.current(100, 1)
          }
        })
      })
    })

    return () => {
      window.cancelAnimationFrame(raf1)
      window.cancelAnimationFrame(raf2)
    }
  }, [content, initialScrollRatio])

  // Track user scroll position and report progress
  useEffect(() => {
    const handleScroll = () => {
      if (!restoredRef.current) return
      const { progress, ratio } = getScrollMetrics()
      onProgressChangeRef.current(progress, ratio)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  return (
    <article
      className="mx-auto max-w-2xl select-text px-6 py-10 sm:px-10 sm:py-14"
      style={{
        fontSize: `${fontSize}px`,
        lineHeight,
      }}
    >
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="mb-6 whitespace-pre-wrap last:mb-0">
          {paragraph}
        </p>
      ))}

      <div
        data-lookup-ignore="true"
        className={`mt-14 border-t pt-6 text-center text-sm italic ${themeStyle.dividerClass} ${themeStyle.mutedClass}`}
      >
        — End of text —
      </div>
    </article>
  )
}
