import { serializeVisibleRangeText } from '../../../../../shared/markdown/markdown-math-selection'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { selectedTextEdges } from '../../../../../shared/native-chat/input/quotes/selection-edge-walker'

const controls =
  'button, input, textarea, [data-native-chat-find-skip], [data-native-chat-secret], [hidden], [aria-hidden="true"], .sr-only'
type Offsets = { startOffset: number; endOffset: number }
type Position = 'raw' | 'content' | 'body'

// Controls can change with the theme or language. Markdown reflow can insert blank separators.
function* runs(root: Element) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let raw = 0
  let content = 0
  let body = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!(node instanceof Text)) {
      continue
    }
    const skip = node.parentElement?.closest(controls)
    const blank = skip || !node.data.trim()
    yield { node, raw, content: skip ? null : content, body: blank ? null : body }
    raw += node.length
    if (!skip) {
      content += node.length
    }
    if (!blank) {
      body += node.length
    }
  }
}

function relativeOffsets(root: Element, start: number, end: number) {
  let contentStart: number | undefined
  let bodyStart: number | undefined
  for (const { node, raw, content, body } of runs(root)) {
    if (raw <= start && start < raw + node.length) {
      if (content !== null) {
        contentStart = content + start - raw
      }
      if (body !== null) {
        bodyStart = body + start - raw
      }
    }
    if (raw < end && end <= raw + node.length) {
      const contentOffsets =
        contentStart !== undefined && content !== null && content !== raw
          ? { startOffset: contentStart, endOffset: content + end - raw }
          : undefined
      const bodyOffsets =
        bodyStart !== undefined && body !== null && body !== content
          ? { startOffset: bodyStart, endOffset: body + end - raw }
          : undefined
      return { contentOffsets, bodyOffsets }
    }
  }
  return {}
}

export function chatAnnotationSource(
  range: Range,
  text: string
): Omit<NativeChatAnnotation, 'id'> | null {
  const edges = selectedTextEdges(range)
  const root = edges?.first.parentElement?.closest<HTMLElement>('[data-native-chat-quote-source]')
  const messageId = root?.dataset.nativeChatFindEntry
  if (
    !root ||
    !messageId ||
    !edges ||
    !root.contains(edges.last) ||
    !root.contains(range.startContainer)
  ) {
    return null
  }
  const before = range.cloneRange()
  before.selectNodeContents(root)
  before.setEnd(range.startContainer, range.startOffset)
  const raw = range.toString()
  const start = before.toString().length + raw.length - raw.trimStart().length
  const end = start + raw.trim().length
  if (end <= start) {
    return null
  }
  return {
    text,
    source: {
      kind: root.closest('[data-native-chat-message-author="user"]') ? 'user' : 'assistant',
      messageId,
      turnId: root.closest<HTMLElement>('[data-quote-turn]')?.dataset.quoteTurn,
      startOffset: start,
      endOffset: end,
      ...relativeOffsets(root, start, end)
    }
  }
}

function matchAt(root: Element, offsets: Offsets, quote: string, position: Position) {
  const { startOffset: start, endOffset: end } = offsets
  const range = root.ownerDocument.createRange()
  for (const run of runs(root)) {
    const at = run[position]
    if (at === null) {
      continue
    }
    const { node } = run
    if (at <= start && start < at + node.length) {
      range.setStart(node, start - at)
    }
    if (at < end && end <= at + node.length) {
      range.setEnd(node, end - at)
      const visible = serializeVisibleRangeText(range, root).trim()
      if (visible === quote || visible.replace(/\s+/gu, ' ') === quote.replace(/\s+/gu, ' ')) {
        return range
      }
      return serializeVisibleRangeText(range, root, { listMarkers: true }).trim() === quote
        ? range
        : null
    }
  }
  return null
}

export function annotationRange(
  root: Element,
  { source, text }: NativeChatAnnotation
): Range | null {
  if (!('messageId' in source) || !text) {
    return null
  }
  const content = source.contentOffsets ?? source
  const exact =
    matchAt(root, source.bodyOffsets ?? content, text, 'body') ??
    matchAt(root, content, text, 'content') ??
    matchAt(root, source, text, 'raw')
  if (exact) {
    return exact
  }
  let visible = ''
  for (const { node, content } of runs(root)) {
    if (content !== null) {
      visible += node.data
    }
  }
  const start = visible.indexOf(text)
  if (start === -1 || visible.includes(text, start + 1)) {
    return null
  }
  return matchAt(root, { startOffset: start, endOffset: start + text.length }, text, 'content')
}
