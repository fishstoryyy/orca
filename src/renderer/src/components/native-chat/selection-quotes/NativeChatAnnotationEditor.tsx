import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'

export function NativeChatAnnotationEditor({
  text,
  context,
  comment = '',
  save,
  send,
  cancel,
  editing = false
}: {
  text: string
  context?: string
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
      {context ? (
        <details className="mb-2 text-xs text-muted-foreground">
          <summary>{t('components.native-chat.annotation.context', 'Included context')}</summary>
          <p className="scrollbar-sleek mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap break-words">
            {context}
          </p>
        </details>
      ) : null}
      <Textarea
        rows={2}
        aria-label={placeholder}
        placeholder={placeholder}
        className="max-h-40 min-h-14 resize-none px-2 py-1.5"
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
              try {
                if (!(await send(value.trim()))) {
                  setFailed(true)
                }
              } catch {
                setFailed(true)
              } finally {
                setBusy(false)
              }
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
