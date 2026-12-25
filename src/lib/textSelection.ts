export interface SelectionAnchorRect {
  top: number
  left: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface SelectedWordInfo {
  word: string
  lookupTerm: string
  sentence: string
  rect: SelectionAnchorRect
}

const ABBREVIATIONS = new Set(['mr.', 'mrs.', 'ms.', 'dr.', 'prof.', 'st.', 'sr.', 'jr.'])

const BLOCK_TAGS = new Set([
  'P',
  'LI',
  'BLOCKQUOTE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'DD',
  'DT',
  'TD',
  'TH',
  'PRE',
  'ARTICLE',
  'SECTION',
  'BODY',
])

export function cleanSelectedText(raw: string): string | null {
  const collapsed = raw.replace(/\s+/g, ' ').trim()
  if (!collapsed) return null

  // Strip leading and trailing punctuation, quotes, dashes, symbols, and whitespace
  const trimmed = collapsed
    .replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, '')
    .trim()

  if (!trimmed || !/\p{L}/u.test(trimmed)) {
    return null
  }

  const words = trimmed.split(/\s+/).filter(Boolean)
  if (words.length === 0 || words.length > 3) {
    return null
  }

  return trimmed
}

function findBlockContainer(node: Node, boundaryRoot: HTMLElement): HTMLElement {
  let current: Node | null = node
  while (current && current !== boundaryRoot) {
    if (current instanceof HTMLElement) {
      if (
        current.classList.contains('textLayer') ||
        BLOCK_TAGS.has(current.tagName)
      ) {
        return current
      }
    }
    current = current.parentNode
  }
  return boundaryRoot
}

function isSentenceBoundaryPunct(text: string, index: number): boolean {
  const ch = text[index]
  if (ch !== '.' && ch !== '!' && ch !== '?') return false

  // Must be followed by whitespace, closing quote, or end of text
  const next = text[index + 1]
  if (next && !/[\s"'”’)\]]/.test(next)) {
    return false
  }

  if (ch === '.') {
    // Check common abbreviations like "Mrs." or "Dr."
    const sliceBefore = text.slice(Math.max(0, index - 6), index + 1).toLowerCase()
    const lastToken = sliceBefore.split(/\s+/).pop() ?? ''
    if (ABBREVIATIONS.has(lastToken)) {
      return false
    }
  }

  return true
}

export function extractContainingSentence(
  range: Range,
  boundaryRoot: HTMLElement,
): string {
  const blockEl = findBlockContainer(range.startContainer, boundaryRoot)
  const doc = blockEl.ownerDocument
  const isPdfTextLayer = blockEl.classList.contains('textLayer')

  const walker = doc.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent) return NodeFilter.FILTER_REJECT
      if (parent.closest('.endOfContent')) return NodeFilter.FILTER_REJECT
      if (!node.textContent) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })

  let fullText = ''
  let selStart = -1
  let selEnd = -1
  let prevParent: HTMLElement | null = null

  let currentNode = walker.nextNode()
  while (currentNode) {
    const nodeText = currentNode.textContent ?? ''
    const parent = currentNode.parentElement

    if (
      isPdfTextLayer &&
      fullText.length > 0 &&
      prevParent &&
      parent &&
      prevParent !== parent &&
      !/\s$/.test(fullText) &&
      !/^\s/.test(nodeText)
    ) {
      fullText += ' '
    }

    const nodeStartIndex = fullText.length
    fullText += nodeText

    if (currentNode === range.startContainer) {
      selStart = nodeStartIndex + range.startOffset
    }
    if (currentNode === range.endContainer) {
      selEnd = nodeStartIndex + range.endOffset
    }

    prevParent = parent
    currentNode = walker.nextNode()
  }

  // Fallback if range container was an Element rather than a Text node
  if (selStart === -1 || selEnd === -1) {
    const fallbackText = range.toString().trim()
    if (!fallbackText) return ''
    const idx = fullText.toLowerCase().indexOf(fallbackText.toLowerCase())
    if (idx !== -1) {
      selStart = idx
      selEnd = idx + fallbackText.length
    } else {
      return fallbackText
    }
  }

  if (selStart > selEnd) {
    ;[selStart, selEnd] = [selEnd, selStart]
  }

  // Scan backwards for sentence start
  let sentStart = 0
  for (let i = selStart - 1; i >= 0; i -= 1) {
    if (fullText[i] === '\n') {
      sentStart = i + 1
      break
    }
    if (isSentenceBoundaryPunct(fullText, i)) {
      sentStart = i + 1
      break
    }
  }

  // Scan forwards for sentence end
  let sentEnd = fullText.length
  for (let i = selEnd; i < fullText.length; i += 1) {
    if (fullText[i] === '\n') {
      sentEnd = i
      break
    }
    if (isSentenceBoundaryPunct(fullText, i)) {
      let endIdx = i + 1
      while (endIdx < fullText.length && /["'”’)\]]/.test(fullText[endIdx])) {
        endIdx += 1
      }
      sentEnd = endIdx
      break
    }
  }

  const sentence = fullText.slice(sentStart, sentEnd).replace(/\s+/g, ' ').trim()
  if (sentence.length <= 320) {
    return sentence
  }

  // Keep a readable window around the selected word if text has very long unbroken clauses
  const relStart = Math.max(0, selStart - sentStart)
  const windowStart = Math.max(0, relStart - 120)
  const windowEnd = Math.min(sentence.length, windowStart + 260)
  const prefix = windowStart > 0 ? '...' : ''
  const suffix = windowEnd < sentence.length ? '...' : ''
  return `${prefix}${sentence.slice(windowStart, windowEnd).trim()}${suffix}`
}

export function buildSelectedWordInfo(
  range: Range,
  boundaryRoot: HTMLElement,
  iframeElement?: HTMLElement | null,
): SelectedWordInfo | null {
  const cleaned = cleanSelectedText(range.toString())
  if (!cleaned) return null

  const rawRect = range.getBoundingClientRect()
  const rect =
    rawRect.width > 0 || rawRect.height > 0
      ? rawRect
      : range.getClientRects()[0]

  if (!rect || (rect.width === 0 && rect.height === 0)) {
    return null
  }

  const iframeRect = iframeElement?.getBoundingClientRect()
  const offsetX = iframeRect ? iframeRect.left : 0
  const offsetY = iframeRect ? iframeRect.top : 0

  const sentence = extractContainingSentence(range, boundaryRoot) || cleaned

  return {
    word: cleaned,
    lookupTerm: cleaned.toLowerCase().replace(/’/g, "'"),
    sentence,
    rect: {
      top: rect.top + offsetY,
      left: rect.left + offsetX,
      right: rect.right + offsetX,
      bottom: rect.bottom + offsetY,
      width: rect.width,
      height: rect.height,
    },
  }
}
