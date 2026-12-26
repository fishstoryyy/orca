import { serializeVisibleRangeText } from '../../../../../shared/markdown/markdown-math-selection'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'

const controls =
  'button, input, textarea, [data-native-chat-find-skip], [data-native-chat-secret], [hidden], [aria-hidden="true"], .sr-only'
type Offsets = { startOffset: number; endOffset: number }

function* runs(root: Element) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let raw = 0
  let content = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!(node instanceof Text)) {
      continue
    }
    const skip = !!node.parentElement?.closest(controls)
    yield { node, raw, content, skip }
    raw += node.length
    if (!skip) {
      content += node.length
    }
  }
}

export function annotationContentOffsets(
  root: Element,
  start: number,
  end: number
): Offsets | undefined {
  if (!root.querySelector(controls)) {
    return undefined
  }
  let startOffset: number | undefined
  for (const { node, raw, content, skip } of runs(root)) {
    if (skip) {
      continue
    }
    if (raw <= start && start < raw + node.length) {
      startOffset = content + start - raw
    }
    if (raw < end && end <= raw + node.length && startOffset !== undefined) {
      const endOffset = content + end - raw
      return endOffset !== end ? { startOffset, endOffset } : undefined
    }
  }
  return undefined
}

function matchAt(root: Element, offsets: Offsets, quote: string, filtered: boolean) {
  const { startOffset: start, endOffset: end } = offsets
  if (start < 0 || start >= end) {
    return null
  }
  const range = root.ownerDocument.createRange()
  for (const { node, raw, content, skip } of runs(root)) {
    if (filtered && skip) {
      continue
    }
    const at = filtered ? content : raw
    if (at <= start && start < at + node.length) {
      range.setStart(node, start - at)
    }
    if (at < end && end <= at + node.length) {
      range.setEnd(node, end - at)
      const visible = serializeVisibleRangeText(range, root).trim()
      if (visible === quote || visible.replace(/\s+/gu, ' ') === quote.replace(/\s+/gu, ' ')) {
        return range
      }
      if (serializeVisibleRangeText(range, root, { listMarkers: true }).trim() === quote) {
        return range
      }
      return null
    }
  }
  return null
}

export function annotationRange(root: Element, item: NativeChatAnnotation): Range | null {
  const { source, text } = item
  if (!('messageId' in source) || !text) {
    return null
  }
  const adjusted = source.contentOffsets && matchAt(root, source.contentOffsets, text, true)
  if (adjusted) {
    return adjusted
  }
  const exact = matchAt(root, source, text, false)
  if (exact) {
    return exact
  }
  // A re-render may move the text. Only recover when the passage identifies a single location.
  let visible = ''
  for (const { node, skip } of runs(root)) {
    if (!skip) {
      visible += node.data
    }
  }
  const start = uniqueOffset(visible, text)
  if (start !== undefined) {
    return matchAt(root, { startOffset: start, endOffset: start + text.length }, text, true)
  }
  const context = annotationContextText(item)
  if (!context) {
    return null
  }
  const block = uniqueOffset(visible, context)
  const local = uniqueOffset(context, text)
  if (block === undefined || local === undefined) {
    return null
  }
  return matchAt(
    root,
    { startOffset: block + local, endOffset: block + local + text.length },
    text,
    true
  )
}

export function uniqueOffset(body: string, excerpt: string) {
  const start = body.indexOf(excerpt)
  return start === -1 || body.includes(excerpt, start + 1) ? undefined : start
}

export function annotationContextText(item: NativeChatAnnotation) {
  const context = item.context
  if (!context) {
    return undefined
  }
  if (context.startsWith('```')) {
    return context.slice(context.indexOf('\n') + 1, context.lastIndexOf('\n'))
  }
  const plain = context
    .replace(/^(?:[-+*]|\d+[.)]|#{1,6})\s+/gmu, '')
    .replace(/(\*\*|__|`|~~|\*)(.+?)\1/gu, '$2')
  return plain.includes(item.text) ? plain : context
}
