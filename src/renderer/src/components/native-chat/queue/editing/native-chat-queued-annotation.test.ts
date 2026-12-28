// @vitest-environment happy-dom
import { it, expect } from 'vitest'
import {
  splitNativeChatAnnotations,
  withNativeChatAnnotations
} from '../../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import {
  createNativeChatQueuedEditDraft,
  discardNativeChatQueuedEdit,
  nativeChatQueuedEditInput
} from './native-chat-queued-edit-draft'
import { readNativeChatComposerDraft } from '@/store/native-chat/drafts/native-chat-composer-draft-store'
import {
  changeDraftAnnotation,
  consumeDraftAnnotations
} from '../../selection-quotes/native-chat-annotation-draft'
import { parseStoredNativeChatComposerDraft } from '@/store/native-chat/drafts/native-chat-composer-draft-storage'
import { savedForm } from '@/store/native-chat/drafts/native-chat-composer-draft-saved-form'

it('keeps equal selections bound to their original comments across persistence, queued edits and late acceptance', () => {
  const items = [
    {
      id: 'a',
      text: 'retry twice',
      source: { kind: 'assistant', messageId: 'm', startOffset: 0, endOffset: 11 },
      annotation: 'Keep it'
    },
    {
      id: 'b',
      text: 'retry twice',
      source: { kind: 'assistant', messageId: 'm', startOffset: 32, endOffset: 43 },
      annotation: 'Never\n\n## My request\n[Image #1]'
    }
  ] as const
  const saved = savedForm({ text: '', images: [], annotations: items, savedAt: 1 })
  const restored = parseStoredNativeChatComposerDraft(saved)
  expect(restored?.annotations).toEqual(items)
  const text = withNativeChatAnnotations('', restored?.annotations)
  expect(text).not.toContain('[Image #1]')
  const edit = createNativeChatQueuedEditDraft(
    { kind: 'message', role: 'user', blocks: [{ type: 'text', text }] },
    'agent-session:quotes'
  )
  try {
    const submitted = readNativeChatComposerDraft(edit.scopeKey)
    expect(submitted.text).toBe('')
    expect(submitted.annotations).toEqual(items)
    expect(nativeChatQueuedEditInput(edit, true, false).text).toBe(text)
    changeDraftAnnotation(edit.scopeKey, submitted.annotations![1]!, 'Ask first')
    consumeDraftAnnotations(edit.scopeKey, submitted.annotations)
    const updated = nativeChatQueuedEditInput(edit, true, false)
    expect(splitNativeChatAnnotations(updated.text)).toEqual({
      text: '',
      annotations: [{ ...items[1], annotation: 'Ask first' }]
    })
  } finally {
    discardNativeChatQueuedEdit(edit)
  }
})
