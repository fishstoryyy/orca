import { useState, type RefObject } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import type { NativeChatComposerHandle } from '@/store/native-chat/mounted-composers/native-chat-composer-handle'
import type { SelectionComment } from '../pane/actions/native-chat-context-menu-target'
import { addDraftAnnotation, makeAnnotation } from './native-chat-annotation-draft'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'

export function NativeChatAnnotationEditor(props: Parameters<typeof CommentInput>[0]) {
  return (
    <PopoverContent
      tone="panel"
      side="top"
      align="start"
      collisionPadding={8}
      onCloseAutoFocus={props.editing ? undefined : (event) => event.preventDefault()}
      onOpenAutoFocus={(event) => {
        const input =
          event.target instanceof HTMLElement ? event.target.querySelector('textarea') : null
        if (input) {
          event.preventDefault()
          input.focus({ preventScroll: true })
        }
      }}
    >
      <CommentInput {...props} />
    </PopoverContent>
  )
}

function CommentInput({
  text,
  comment = '',
  save,
  send,
  cancel,
  editing = false
}: {
  text: string
  comment?: string
  save: (comment: string) => void
  send?: (comment: string) => Promise<boolean>
  cancel: () => void
  editing?: boolean
}) {
  const t = useTranslate()
  const [value, setValue] = useState(comment)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const placeholder = t('components.native-chat.annotation.placeholder', 'Add an optional comment…')
  const submit = () => {
    if (!busy) {
      save(value.trim())
    }
  }
  return (
    <div
      className="scrollbar-sleek max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1rem)] overflow-y-auto p-2"
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="scrollbar-sleek mb-2 max-h-24 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-border pl-2 text-xs text-muted-foreground">
        {text}
      </div>
      <Textarea
        rows={2}
        aria-label={placeholder}
        placeholder={placeholder}
        className="max-h-40 min-h-14 resize-none"
        value={value}
        disabled={busy}
        onChange={(event) => {
          setFailed(false)
          setValue(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}
      />
      {failed ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {t('components.native-chat.messageNotSent', 'Message not sent')}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap justify-end gap-1">
        <Button size="xs" variant="ghost" disabled={busy} onClick={cancel}>
          {t('common.cancel', 'Cancel')}
        </Button>
        {send ? (
          <Button
            size="xs"
            variant="ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const accepted = await send(value.trim()).catch(() => false)
              setBusy(false)
              setFailed(!accepted)
            }}
          >
            {t('components.native-chat.annotation.send', 'Send only this')}
          </Button>
        ) : null}
        <Button size="xs" disabled={busy} onClick={submit}>
          {editing
            ? t('common.save', 'Save')
            : t('components.native-chat.annotation.add', 'Add to reply')}
        </Button>
      </div>
    </div>
  )
}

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
      <NativeChatAnnotationEditor
        text={selection.text}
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
    </Popover>
  )
}
