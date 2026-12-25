import { AlertTriangle, FileWarning, Info, Loader2 } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import 'pdfjs-dist/web/pdf_viewer.css'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { READER_THEME_STYLES, type ReaderTheme } from '../lib/readerPrefs'
import { MAX_PDF_ZOOM, MIN_PDF_ZOOM } from './PdfControls'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

interface PdfReaderProps {
  fileBlob: Blob
  currentPage: number
  zoom: number
  fitToWidth: boolean
  theme: ReaderTheme
  onDocumentReady: (numPages: number) => void
  onEffectiveZoomChange: (effectiveZoom: number) => void
  onDocumentError: (hasError: boolean) => void
}

function getFriendlyPdfError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String(err.name)
    if (name === 'PasswordException') {
      return 'This PDF is password-protected. Encrypted PDFs are not supported yet.'
    }
    if (
      name === 'InvalidPDFException' ||
      name === 'MissingPDFException' ||
      name === 'FormatError' ||
      name === 'UnexpectedResponseException'
    ) {
      return 'This PDF appears to be corrupted or uses an unsupported PDF format.'
    }
  }
  return 'Could not open this PDF file. Please verify the file is valid.'
}

function isCancellationError(err: unknown): boolean {
  if (!err || typeof err !== 'object' || !('name' in err)) {
    return false
  }
  const name = String(err.name)
  return name === 'RenderingCancelledException' || name === 'AbortException'
}

export function PdfReader({
  fileBlob,
  currentPage,
  zoom,
  fitToWidth,
  theme,
  onDocumentReady,
  onEffectiveZoomChange,
  onDocumentError,
}: PdfReaderProps) {
  const viewportContainerRef = useRef<HTMLDivElement>(null)
  const pageFrameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerDivRef = useRef<HTMLDivElement>(null)

  const pdfDocRef = useRef<PDFDocumentProxy | null>(null)
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const textLayerTaskRef = useRef<pdfjsLib.TextLayer | null>(null)
  const prevPageRef = useRef<number>(currentPage)

  const onDocumentReadyRef = useRef(onDocumentReady)
  const onEffectiveZoomChangeRef = useRef(onEffectiveZoomChange)
  const onDocumentErrorRef = useRef(onDocumentError)

  useEffect(() => {
    onDocumentReadyRef.current = onDocumentReady
    onEffectiveZoomChangeRef.current = onEffectiveZoomChange
    onDocumentErrorRef.current = onDocumentError
  }, [onDocumentReady, onEffectiveZoomChange, onDocumentError])

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [docLoading, setDocLoading] = useState(true)
  const [docError, setDocError] = useState<string | null>(null)
  const [pageRendering, setPageRendering] = useState(false)
  const [hasSelectableText, setHasSelectableText] = useState(true)
  const [containerWidth, setContainerWidth] = useState(0)

  const themeStyle = READER_THEME_STYLES[theme]

  // Track available container width for Fit-to-Width scaling once viewport mounts
  useEffect(() => {
    const el = viewportContainerRef.current
    if (!el) return

    const updateWidth = () => {
      setContainerWidth(el.clientWidth)
    }

    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [pdfDoc, docLoading, docError])

  // Load PDF document and release resources on unmount or file change
  useEffect(() => {
    let cancelled = false

    ;(async () => {
      try {
        const buffer = await fileBlob.arrayBuffer()
        if (cancelled) return

        setDocError(null)
        onDocumentErrorRef.current(false)

        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
        })
        loadingTaskRef.current = loadingTask

        const doc = await loadingTask.promise
        if (cancelled) {
          await doc.cleanup().catch(() => {})
          await loadingTask.destroy().catch(() => {})
          return
        }

        if (doc.numPages <= 0) {
          await doc.cleanup().catch(() => {})
          await loadingTask.destroy().catch(() => {})
          setDocError('This PDF document contains no pages.')
          onDocumentErrorRef.current(true)
          return
        }

        pdfDocRef.current = doc
        setPdfDoc(doc)
        onDocumentReadyRef.current(doc.numPages)
      } catch (err) {
        if (!cancelled) {
          setDocError(getFriendlyPdfError(err))
          onDocumentErrorRef.current(true)
        }
      } finally {
        if (!cancelled) {
          setDocLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
      renderTaskRef.current?.cancel()
      renderTaskRef.current = null
      textLayerTaskRef.current?.cancel()
      textLayerTaskRef.current = null

      const activeDoc = pdfDocRef.current
      pdfDocRef.current = null
      const activeTask = loadingTaskRef.current
      loadingTaskRef.current = null

      void (async () => {
        if (activeDoc) {
          await activeDoc.cleanup().catch(() => {})
        }
        if (activeTask) {
          await activeTask.destroy().catch(() => {})
        }
      })()
    }
  }, [fileBlob])

  // Render active page to canvas + aligned TextLayer, cancelling prior tasks
  useEffect(() => {
    if (!pdfDoc) return
    const measuredWidth =
      containerWidth || viewportContainerRef.current?.clientWidth || 0
    if (fitToWidth && measuredWidth <= 0) return

    let cancelled = false

    renderTaskRef.current?.cancel()
    renderTaskRef.current = null
    textLayerTaskRef.current?.cancel()
    textLayerTaskRef.current = null

    if (prevPageRef.current !== currentPage) {
      prevPageRef.current = currentPage
      window.scrollTo(0, 0)
    }

    ;(async () => {
      setPageRendering(true)
      try {
        const safePage = Math.max(1, Math.min(pdfDoc.numPages, currentPage))
        const page = await pdfDoc.getPage(safePage)
        if (cancelled) return

        let targetScale = zoom
        if (fitToWidth && measuredWidth > 0) {
          const baseViewport = page.getViewport({ scale: 1 })
          const horizontalPadding = measuredWidth < 640 ? 24 : 56
          const availableWidth = Math.max(240, measuredWidth - horizontalPadding)
          targetScale = Math.min(
            MAX_PDF_ZOOM,
            Math.max(MIN_PDF_ZOOM, availableWidth / baseViewport.width),
          )
        }

        onEffectiveZoomChangeRef.current(targetScale)

        const viewport = page.getViewport({ scale: targetScale })
        const canvas = canvasRef.current
        const textLayerDiv = textLayerDivRef.current
        const pageFrame = pageFrameRef.current
        if (!canvas || !textLayerDiv || !pageFrame || cancelled) return

        const dpr = window.devicePixelRatio || 1
        const cssWidth = Math.floor(viewport.width)
        const cssHeight = Math.floor(viewport.height)

        canvas.width = Math.floor(viewport.width * dpr)
        canvas.height = Math.floor(viewport.height * dpr)
        canvas.style.width = `${cssWidth}px`
        canvas.style.height = `${cssHeight}px`

        pageFrame.style.width = `${cssWidth}px`
        pageFrame.style.height = `${cssHeight}px`
        pageFrame.style.setProperty('--scale-factor', String(viewport.scale))
        pageFrame.style.setProperty('--user-unit', String(viewport.userUnit))
        pageFrame.style.setProperty(
          '--total-scale-factor',
          String(viewport.scale),
        )
        pageFrame.style.setProperty('--scale-round-x', '1px')
        pageFrame.style.setProperty('--scale-round-y', '1px')

        const renderTask = page.render({
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        })
        renderTaskRef.current = renderTask
        await renderTask.promise
        if (cancelled) return

        const textContent = await page.getTextContent()
        if (cancelled) return

        const pageHasText = textContent.items.some(
          (item) => 'str' in item && item.str.trim().length > 0,
        )
        setHasSelectableText(pageHasText)

        textLayerDiv.innerHTML = ''
        const textLayer = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textLayerDiv,
          viewport,
        })
        textLayerTaskRef.current = textLayer
        await textLayer.render()
      } catch (err) {
        if (!cancelled && !isCancellationError(err)) {
          setDocError(getFriendlyPdfError(err))
          onDocumentErrorRef.current(true)
        }
      } finally {
        if (!cancelled) {
          setPageRendering(false)
        }
      }
    })()

    return () => {
      cancelled = true
      renderTaskRef.current?.cancel()
      renderTaskRef.current = null
      textLayerTaskRef.current?.cancel()
      textLayerTaskRef.current = null
    }
  }, [pdfDoc, currentPage, zoom, fitToWidth, containerWidth])

  if (docLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-xl border border-[#263449] bg-[#182235] px-5 py-4 text-sm text-slate-200">
          <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
          <span>Rendering PDF document...</span>
        </div>
      </div>
    )
  }

  if (docError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-xl border border-[#263449] bg-[#182235] p-6 text-slate-100 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-white">
              Cannot display PDF
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {docError}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={viewportContainerRef}
      className="w-full overflow-x-auto px-3 py-6 sm:px-7 sm:py-8"
    >
      {!hasSelectableText && !pageRendering && (
        <div
          role="status"
          data-lookup-ignore="true"
          className={`mx-auto mb-4 flex max-w-2xl items-center gap-2.5 rounded-lg border px-4 py-2.5 text-xs sm:text-sm ${themeStyle.dividerClass} ${
            theme === 'dark'
              ? 'bg-[#182235] text-amber-200'
              : theme === 'sepia'
                ? 'bg-[#EAE0C8] text-[#4E342E]'
                : 'bg-amber-50 text-amber-900'
          }`}
        >
          <FileWarning className="h-4 w-4 shrink-0" />
          <span>
            No selectable text found on this page — this appears to be a scanned
            or image-only PDF.
          </span>
        </div>
      )}

      {/* Centered PDF Page Frame (0px border offset so Canvas & TextLayer align exactly) */}
      <div
        ref={pageFrameRef}
        data-testid="pdf-page-frame"
        className="relative mx-auto overflow-hidden bg-white shadow-2xl ring-1 ring-black/20"
        style={
          {
            '--scale-round-x': '1px',
            '--scale-round-y': '1px',
          } as CSSProperties
        }
      >
        <canvas ref={canvasRef} className="block" />
        <div
          ref={textLayerDivRef}
          data-testid="pdf-text-layer"
          className="textLayer"
        />

        {pageRendering && (
          <div
            data-lookup-ignore="true"
            className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-slate-900/75 px-2.5 py-1 text-xs text-slate-200 backdrop-blur-xs"
          >
            <Info className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Rendering...</span>
          </div>
        )}
      </div>
    </div>
  )
}
