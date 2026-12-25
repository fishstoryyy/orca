import {
  sliceAtCodeUnitLimit,
  sliceTailAtCodeUnitLimit
} from '../../../../../shared/text/surrogate-safe-text-slice'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { selectedTextEdges } from '../../../../../shared/native-chat/input/quotes/selection-edge-walker'

export function chatAnnotationSource(
  range: Range,
  text: string
): Omit<NativeChatAnnotation, 'id'> | null {
  const edges = selectedTextEdges(range)
  const first = edges?.first.parentElement
  const root = first?.closest<HTMLElement>('[data-native-chat-quote-source]')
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
  const startOffset = before.toString().length + raw.length - raw.trimStart().length
  const endOffset = startOffset + raw.trim().length
  if (endOffset <= startOffset) {
    return null
  }
  const turnId = root.closest<HTMLElement>('[data-quote-turn]')?.dataset.quoteTurn
  const kind = root.closest('[data-native-chat-message-author="user"]') ? 'user' : 'assistant'
  const block = first?.closest<HTMLElement>('p,li,pre,td,th,blockquote,h1,h2,h3,h4,h5,h6')
  const context =
    block && root.contains(block) && block.contains(edges.last) && text.length < 160
      ? selectionContext(block, range, text)
      : undefined
  return { text, context, source: { kind, messageId, turnId, startOffset, endOffset } }
}

// Anchor repeated phrases to their actual occurrence, never to the first text match.
function selectionContext(block: HTMLElement, range: Range, text: string) {
  const visible = block.innerText
  let start = visible.indexOf(text)
  if (start === -1 || visible.trim() === text) {
    return undefined
  }
  if (start !== visible.lastIndexOf(text)) {
    if (!block.contains(range.startContainer) || block.textContent !== visible) {
      return undefined
    }
    const prefix = range.cloneRange()
    prefix.selectNodeContents(block)
    prefix.setEnd(range.startContainer, range.startOffset)
    const raw = range.toString()
    start = prefix.toString().length + raw.length - raw.trimStart().length
    if (!visible.startsWith(text, start)) {
      return undefined
    }
  }
  const end = start + text.length
  const left = visible.slice(0, start)
  const right = visible.slice(end)
  const previous = left.lastIndexOf(text)
  const next = right.indexOf(text)
  const before = sliceTailAtCodeUnitLimit(
    previous === -1 ? left : left.slice(previous + text.length).replace(/^[.!?。！？]\s*/u, ''),
    160
  )
  const after = sliceAtCodeUnitLimit(
    next === -1 ? right : right.slice(0, next).replace(/([.!?。！？])\s[\s\S]*$/u, '$1'),
    160
  )
  const context = `${before}${text}${after}`.trim()
  return context === text ? undefined : context
}

export function annotationRange(root: Element, item: NativeChatAnnotation) {
  if (!('messageId' in item.source)) {
    return null
  }
  const { startOffset, endOffset } = item.source
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = offset + (node.nodeValue?.length ?? 0)
    if (startOffset >= offset && startOffset < end) {
      range.setStart(node, startOffset - offset)
    }
    if (endOffset <= end) {
      range.setEnd(node, endOffset - offset)
      return range.toString().replace(/\s/g, '') === item.text.replace(/\s/g, '') ? range : null
    }
    offset = end
  }
  return null
}
