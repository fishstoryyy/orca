import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import type { AnnotationBatch } from '../../../../../shared/native-chat/input/quotes/native-chat-annotation-references'
import {
  ANNOTATIONS_HEADING,
  splitNativeChatAnnotations
} from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { deriveNativeChatRowContent } from '../../../../../shared/native-chat/transcript/row-content/native-chat-row-content'

export type Batches = readonly AnnotationBatch[]
const parsed = new WeakMap<NativeChatMessage, Batches>()
function messageBatch(message: NativeChatMessage) {
  if (message.from || message.asker || message.automationRun) {
    return undefined
  }
  const cached = parsed.get(message)
  if (cached) {
    return cached
  }
  if (
    !message.blocks.some(
      (block) => block.type === 'text' && block.text.startsWith(ANNOTATIONS_HEADING)
    )
  ) {
    return undefined
  }
  const { annotations } = splitNativeChatAnnotations(
    deriveNativeChatRowContent(message.blocks).markdown
  )
  if (!annotations) {
    return undefined
  }
  const batch = [{ messageId: message.id, items: annotations }]
  parsed.set(message, batch)
  return batch
}

// Steers can share a turn, and neighboring rows can belong to interleaved turns.
export function collectTurnAnnotations() {
  const turns = new Map<string, Batches>()
  return (message: NativeChatMessage, key: string | undefined) => {
    if (key === undefined) {
      return undefined
    }
    if (message.role === 'user') {
      const batch = messageBatch(message)
      if (batch) {
        const previous = turns.get(key)
        turns.set(key, previous ? [...batch, ...previous] : batch)
      }
    }
    return message.role === 'assistant' ? turns.get(key) : undefined
  }
}
