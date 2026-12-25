import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  buildSelectedWordInfo,
  type SelectedWordInfo,
} from '../lib/textSelection'

interface UseWordSelectionOptions {
  containerRef: RefObject<HTMLElement | null>
  popoverRef: RefObject<HTMLElement | null>
  enabled: boolean
}

function isIgnoredElement(node: Node | null): boolean {
  if (!node) return false
  const el = node instanceof HTMLElement ? node : node.parentElement
  return Boolean(el?.closest('[data-lookup-ignore="true"]'))
}

export function useWordSelection({
  containerRef,
  popoverRef,
  enabled,
}: UseWordSelectionOptions) {
  const [selection, setSelection] = useState<SelectedWordInfo | null>(null)
  const selectionChangeTimerRef = useRef<number | null>(null)

  const clearSelection = useCallback(() => {
    setSelection(null)
  }, [])

  const inspectDomSelection = useCallback(() => {
    if (!enabled) return
    const container = containerRef.current
    if (!container) return

    const domSelection = window.getSelection()
    if (!domSelection || domSelection.rangeCount === 0 || domSelection.isCollapsed) {
      return
    }

    const range = domSelection.getRangeAt(0)
    if (
      !container.contains(range.commonAncestorContainer) ||
      isIgnoredElement(range.commonAncestorContainer)
    ) {
      return
    }

    const info = buildSelectedWordInfo(range, container)
    setSelection(info)
  }, [containerRef, enabled])

  const selectFromExternalRange = useCallback(
    (
      range: Range,
      boundaryRoot: HTMLElement,
      iframeElement?: HTMLElement | null,
    ) => {
      if (!enabled) return
      const info = buildSelectedWordInfo(range, boundaryRoot, iframeElement)
      setSelection(info)
    },
    [enabled],
  )

  useEffect(() => {
    if (!enabled) return

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null
      if (target && popoverRef.current?.contains(target)) {
        return
      }
      if (target && !containerRef.current?.contains(target)) {
        setSelection(null)
      }
    }

    const handlePointerUp = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null
      if (target && popoverRef.current?.contains(target)) {
        return
      }

      window.setTimeout(() => {
        const container = containerRef.current
        if (target && (!container || !container.contains(target))) {
          setSelection(null)
          return
        }

        const domSelection = window.getSelection()
        if (
          !domSelection ||
          domSelection.rangeCount === 0 ||
          domSelection.isCollapsed
        ) {
          setSelection(null)
          return
        }

        const range = domSelection.getRangeAt(0)
        if (
          !container ||
          !container.contains(range.commonAncestorContainer) ||
          isIgnoredElement(range.commonAncestorContainer)
        ) {
          setSelection(null)
          return
        }

        inspectDomSelection()
      }, 16)
    }

    const handleSelectionChange = () => {
      const domSelection = window.getSelection()
      const container = containerRef.current
      if (
        !domSelection ||
        domSelection.rangeCount === 0 ||
        domSelection.isCollapsed
      ) {
        return
      }
      const range = domSelection.getRangeAt(0)
      if (
        !container ||
        !container.contains(range.commonAncestorContainer) ||
        isIgnoredElement(range.commonAncestorContainer)
      ) {
        return
      }

      if (selectionChangeTimerRef.current !== null) {
        window.clearTimeout(selectionChangeTimerRef.current)
      }
      selectionChangeTimerRef.current = window.setTimeout(() => {
        selectionChangeTimerRef.current = null
        inspectDomSelection()
      }, 220)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('mouseup', handlePointerUp)
    document.addEventListener('touchend', handlePointerUp, { passive: true })
    document.addEventListener('selectionchange', handleSelectionChange)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('mouseup', handlePointerUp)
      document.removeEventListener('touchend', handlePointerUp)
      document.removeEventListener('selectionchange', handleSelectionChange)
      if (selectionChangeTimerRef.current !== null) {
        window.clearTimeout(selectionChangeTimerRef.current)
        selectionChangeTimerRef.current = null
      }
    }
  }, [containerRef, enabled, inspectDomSelection, popoverRef])

  return {
    selection,
    clearSelection,
    selectFromExternalRange,
  }
}
