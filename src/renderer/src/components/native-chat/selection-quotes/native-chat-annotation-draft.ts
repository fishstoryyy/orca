import { useSyncExternalStore } from 'react'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { stripNativeChatAddedText } from '../composer/controls/native-chat-hidden-characters'
import {
  appendToNativeChatComposerDraft,
  readNativeChatComposerDraft,
  subscribeToNativeChatComposerDraft,
  updateNativeChatComposerDraft
} from '../drafts/native-chat-composer-draft-store'

export function useDraftAnnotations(scope: string) {
  return useSyncExternalStore(
    (listener) => subscribeToNativeChatComposerDraft(scope, listener),
    () => readNativeChatComposerDraft(scope).annotations
  )
}

export function makeAnnotation(
  scope: string,
  selection: Omit<NativeChatAnnotation, 'id'>
): NativeChatAnnotation {
  const clean = (value: string) => stripNativeChatAddedText(scope, value)
  return {
    id: createNonSecureContextUuid(),
    source:
      'label' in selection.source
        ? { ...selection.source, label: clean(selection.source.label) }
        : selection.source,
    text: clean(selection.text),
    ...(selection.context && { context: clean(selection.context) }),
    ...(selection.annotation && { annotation: clean(selection.annotation) })
  }
}

export function addDraftAnnotation(scope: string, item: NativeChatAnnotation) {
  if (item.text.trim()) {
    appendToNativeChatComposerDraft(scope, { annotations: [item] })
  }
}

export function changeDraftAnnotation(scope: string, item: NativeChatAnnotation, comment?: string) {
  const items = readNativeChatComposerDraft(scope).annotations
  if (!items?.includes(item)) {
    return
  }
  const annotations =
    comment === undefined
      ? items.filter((other) => other !== item)
      : items.map((other) =>
          other === item
            ? { ...item, annotation: stripNativeChatAddedText(scope, comment) || undefined }
            : other
        )
  updateNativeChatComposerDraft(scope, { annotations }, 'immediate')
}

export function consumeDraftAnnotations(
  scope: string,
  sent: readonly NativeChatAnnotation[] | undefined
) {
  const items = readNativeChatComposerDraft(scope).annotations
  if (!items || !sent?.length) {
    return
  }
  updateNativeChatComposerDraft(
    scope,
    { annotations: items.filter((item) => !sent.includes(item)) },
    'immediate'
  )
}
