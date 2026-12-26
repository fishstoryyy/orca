import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { annotationRange } from './native-chat-annotation-range'

const layerName = 'orca-quote-active'

function targetRange(row: HTMLElement, messageId: string, item: NativeChatAnnotation) {
  if ('messageId' in item.source && messageId === item.source.messageId) {
    for (const element of row.querySelectorAll(
      `[data-native-chat-quote-source][data-native-chat-find-entry="${CSS.escape(messageId)}"]`
    )) {
      const range = annotationRange(element, item)
      if (range) {
        return range
      }
    }
    return null
  }
  const saved = row.querySelector(`[data-sent-annotation="${CSS.escape(item.id)}"]`)
  if (!saved) {
    return null
  }
  const range = row.ownerDocument.createRange()
  range.selectNodeContents(saved)
  return range
}

export function annotationLanding(
  scroller: HTMLElement,
  row: HTMLElement,
  messageId: string,
  item: NativeChatAnnotation
) {
  const range = targetRange(row, messageId, item)
  if (!range) {
    return null
  }
  const top = range.getBoundingClientRect().top - row.getBoundingClientRect().top
  const offset = Math.max(0, top - scroller.clientHeight / 4)
  // Keep the range highlighted through a virtualizer remount, without disturbing draft highlights.
  let paint: Highlight | undefined
  let current: Range | null = range
  let frame = 0
  let attempts = 0
  function reveal() {
    if (!globalThis.CSS?.highlights || !globalThis.Highlight) {
      return
    }
    const target = scroller.querySelector<HTMLElement>(
      `[data-native-chat-message-id="${CSS.escape(messageId)}"]`
    )
    current = target && targetRange(target, messageId, item)
    if (!current) {
      if (++attempts < 12) {
        frame = requestAnimationFrame(reveal)
      }
      return
    }
    paint = CSS.highlights.get(layerName) ?? new Highlight()
    paint.add(current)
    CSS.highlights.set(layerName, paint)
  }
  frame = requestAnimationFrame(reveal)
  const cancel = () => {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    if (current) {
      paint?.delete(current)
    }
  }
  const timer = setTimeout(cancel, 2400)
  return { offset, cancel }
}
