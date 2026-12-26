import {
  createMarkdownFenceRangeCursor,
  getMarkdownFenceRanges
} from '../../../markdown/markdown-fence-scanner'
import { indexCodeSpans } from '../../../markdown/markdown-plain-delimiters'
import type { NativeChatAnnotation } from './native-chat-annotations'

export type AnnotationBatch = { messageId: string; items: readonly NativeChatAnnotation[] }
export type AnnotationReference = { item: NativeChatAnnotation; messageId: string; index: number }

export const ANNOTATION_MARKER = ':orca-annotation{'
const marker = /:orca-annotation\{([^{}\r\n]{0,200})\}/gu

export function resolveAnnotationReference(
  attributes: string,
  batches: readonly AnnotationBatch[]
): AnnotationReference | null {
  const match = /^\s*index="([1-9]\d{0,5})"(?:\s+id="([\w-]{1,128})")?\s*$/u.exec(attributes)
  if (!match) {
    return null
  }
  const [, position, id] = match
  let result: AnnotationReference | null = null
  for (const { items, messageId } of batches) {
    const at = id ? items.findIndex((item) => item.id === id) : Number(position) - 1
    const item = items[at]
    if (!item) {
      continue
    }
    // An index is local to one submission. A turn may include several steers.
    if (result) {
      return null
    }
    result = { item, messageId, index: at + 1 }
  }
  return result
}

export function plainReferenceLabel(attributes: string) {
  const number = /\bindex="([1-9]\d{0,5})"/u.exec(attributes)?.[1]
  return number ? `[${number}]` : ''
}

export function annotationMarkers(text: string) {
  return text.matchAll(marker)
}

// The renderer paces text one piece at a time, including the middle of an id.
export function withoutPendingAnnotation(text: string): string {
  const end = text.slice(-220)
  const colon = end.lastIndexOf(':')
  if (colon === -1) {
    return text
  }
  const tail = end.slice(colon)
  const start = text.length - tail.length
  if (tail.length >= 2 && ANNOTATION_MARKER.startsWith(tail)) {
    return text.slice(0, start)
  }
  return tail.startsWith(ANNOTATION_MARKER) && !/[}\r\n]/u.test(tail) ? text.slice(0, start) : text
}

export function readableAnnotationReferences(text: string): string {
  if (!text.includes(ANNOTATION_MARKER)) {
    return text
  }
  const fenced = createMarkdownFenceRangeCursor(getMarkdownFenceRanges(text))
  const spans = indexCodeSpans(text).entries()
  let span = spans.next()
  return text.replace(marker, (raw: string, attributes: string, at: number) => {
    if (fenced(at)) {
      return raw
    }
    while (!span.done && span.value[1] <= at) {
      span = spans.next()
    }
    if (!span.done && span.value[0] <= at) {
      return raw
    }
    return plainReferenceLabel(attributes)
  })
}
