import type { RefObject } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import type { NativeChatComposerHandle } from '../composer/native-chat-composer-types'
import type { SelectionComment } from '../pane/actions/native-chat-context-menu-target'
import { NativeChatAnnotationEditor } from './NativeChatAnnotationEditor'
import { addDraftAnnotation, makeAnnotation } from './native-chat-annotation-draft'

export function NativeChatSelectionComment({
  composerRef,
  point,
  comment,
  close
}: {
  composerRef: RefObject<NativeChatComposerHandle | null>
  point: { x: number; y: number }
  comment: SelectionComment
  close: () => void
}) {
  const { scope, selection } = comment
  const available = () =>
    composerRef.current?.annotationScope === scope && composerRef.current.acceptsText()
  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) {
          close()
        }
      }}
    >
      <PopoverAnchor
        virtualRef={{ current: { getBoundingClientRect: () => new DOMRect(point.x, point.y) } }}
      />
      <PopoverContent
        tone="panel"
        side="top"
        align="start"
        collisionPadding={8}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          const input =
            event.target instanceof HTMLElement ? event.target.querySelector('textarea') : null
          if (input) {
            event.preventDefault()
            input.focus({ preventScroll: true })
          }
        }}
      >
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
      </PopoverContent>
    </Popover>
  )
}
