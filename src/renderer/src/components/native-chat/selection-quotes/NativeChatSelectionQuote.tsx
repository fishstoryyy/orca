import { NativeChatAnnotationEditor } from './NativeChatAnnotationEditor'
import { chatAnnotationSource } from './native-chat-annotation-source'
import { makeAnnotation, addDraftAnnotation } from './native-chat-annotation-draft'
import type { RefObject } from 'react'
import { copySelectedTextFromUserInput } from '@/lib/clipboard/copy-selected-text-from-user-input'
import { useAppStore } from '../../../store/index'
import type { NativeChatComposerHandle } from '../composer/native-chat-composer-types'
import {
  formatNativeChatQuote,
  readNativeChatQuotableSelection
} from '../../../../../shared/native-chat/input/quotes/native-chat-quote-selection'
import { readNativeChatTranscriptSelection } from './native-chat-transcript-selection'
import { SelectionAddToChatPopover } from './SelectionAddToChatPopover'

function copyTranscriptSelectionOnSelect(root: HTMLElement): void {
  if (!useAppStore.getState().settings?.terminalClipboardOnSelect) {
    return
  }
  // Swallowed like the terminal's copy on select: a failed copy leaves the selection to retry.
  void copySelectedTextFromUserInput({
    text: readNativeChatTranscriptSelection(root),
    writeClipboardText: window.api.ui.writeClipboardText
  }).catch(() => {})
}

/** A box a selection is quoted into: chat's composer, or an item's comment box. */
export type NativeChatQuoteTarget = Pick<
  NativeChatComposerHandle,
  'acceptsText' | 'appendText' | 'sendAnnotation' | 'annotationScope'
>

/** The quote target of a box built on chat's composer. */
export function composerQuoteTarget(
  composer: RefObject<NativeChatComposerHandle | null>
): NativeChatQuoteTarget {
  return {
    acceptsText: () => composer.current?.acceptsText() === true,
    appendText: (text, options) => composer.current?.appendText(text, options)
  }
}

export function NativeChatSelectionQuote({
  rootRef,
  composerRef,
  enabled
}: {
  rootRef: RefObject<HTMLElement | null>
  composerRef: RefObject<NativeChatQuoteTarget | null>
  enabled: boolean
}): React.JSX.Element {
  return (
    <SelectionAddToChatPopover
      rootRef={rootRef}
      enabled={enabled}
      readQuotable={(root) => {
        const target = composerRef.current
        if (!target?.acceptsText()) {
          return null
        }
        const selected = readNativeChatQuotableSelection(root)
        const scope = target.annotationScope
        if (!selected || !scope) {
          return selected
        }
        const selection = chatAnnotationSource(selected.range, selected.text)
        if (!selection) {
          return selected
        }
        const available = () =>
          composerRef.current?.annotationScope === scope && composerRef.current.acceptsText()
        return {
          ...selected,
          editor: (close: () => void) => (
            <NativeChatAnnotationEditor
              text={selection.text}
              context={selection.context}
              cancel={close}
              save={(annotation) => {
                if (!available()) {
                  return
                }
                addDraftAnnotation(scope, makeAnnotation(scope, { ...selection, annotation }))
                close()
              }}
              send={async (annotation) => {
                if (!available()) {
                  return false
                }
                const accepted = await composerRef.current?.sendAnnotation?.(
                  makeAnnotation(scope, { ...selection, annotation })
                )
                if (accepted) {
                  close()
                }
                return Boolean(accepted)
              }}
            />
          )
        }
      }}
      onSelectionSettled={copyTranscriptSelectionOnSelect}
      onAdd={(text) => composerRef.current?.appendText(formatNativeChatQuote(text))}
    />
  )
}
