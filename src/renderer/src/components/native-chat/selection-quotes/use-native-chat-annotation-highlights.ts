import { useEffect, type RefObject } from 'react'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { annotationRange } from './native-chat-annotation-source'

export function useNativeChatAnnotationHighlights(
  ref: RefObject<HTMLElement | null>,
  items: readonly NativeChatAnnotation[] | undefined,
  active: string | undefined
) {
  useEffect(() => {
    const transcript = ref.current
      ?.closest('[data-native-chat-root]')
      ?.querySelector('[data-native-chat-scroll]')
    if (!transcript || !items?.length || !globalThis.CSS?.highlights || !globalThis.Highlight) {
      return
    }
    const ids = new Set(
      items.flatMap(({ source }) => ('messageId' in source ? [source.messageId] : []))
    )
    if (!ids.size) {
      return
    }
    const ranges = new Map<NativeChatAnnotation, { range: Range; paint: Highlight }>()
    const clear = () => {
      for (const { range, paint } of ranges.values()) {
        paint.delete(range)
      }
      ranges.clear()
    }
    function paint(name: string) {
      const existing = CSS.highlights.get(name)
      if (existing) {
        return existing
      }
      const fresh = new Highlight()
      CSS.highlights.set(name, fresh)
      return fresh
    }
    const update = () => {
      clear()
      for (const item of items) {
        if (!('messageId' in item.source)) {
          continue
        }
        const host = transcript.querySelector(
          `[data-native-chat-quote-source][data-native-chat-find-entry="${CSS.escape(item.source.messageId)}"]`
        )
        const range = host && annotationRange(host, item)
        if (!range) {
          continue
        }
        const layer = paint(item.id === active ? 'orca-quote-active' : 'orca-quote')
        layer.add(range)
        ranges.set(item, { range, paint: layer })
      }
    }
    update()
    // Virtualized rows can disappear and return while the same draft stays open.
    let frame = 0
    const observer = new MutationObserver((mutations) => {
      if (frame) {
        return
      }
      // Streaming a different reply leaves these ranges intact.
      const relevant = mutations.some(({ target }) => {
        const element = target instanceof Element ? target : target.parentElement
        const message = element?.closest<HTMLElement>('[data-native-chat-find-entry]')
        return !message || ids.has(message.dataset.nativeChatFindEntry ?? '')
      })
      if (relevant) {
        frame = requestAnimationFrame(() => {
          frame = 0
          update()
        })
      }
    })
    observer.observe(transcript, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      clear()
    }
  }, [ref, items, active])
}
