import { annotationContextText } from './native-chat-annotation-range'
import { sliceTailAtCodeUnitLimit } from '../../../../../shared/text/surrogate-safe-text-slice'
import { useRef, useState } from 'react'
import { ArrowUpRight, Quote, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { requestNativeChatMessageReveal } from '../composer/reply/native-chat-reply-context'
import { changeDraftAnnotation, useDraftAnnotations } from './native-chat-annotation-draft'
import { NativeChatAnnotationEditor } from './NativeChatAnnotationEditor'
import { useNativeChatAnnotationHighlights } from './use-native-chat-annotation-highlights'

function QuoteLabel({ item }: { item: NativeChatAnnotation }) {
  const context = annotationContextText(item)
  const position = context?.indexOf(item.text) ?? -1
  const before = position > 0 ? context?.slice(0, position) : undefined
  const after = position === 0 ? context?.slice(item.text.length) : undefined
  return (
    <span className="block truncate text-xs text-muted-foreground">
      {'label' in item.source ? <>{item.source.label} · </> : null}
      {before && before.length > 40 ? '…' : null}
      {before ? sliceTailAtCodeUnitLimit(before, 40) : null}
      <span className="font-medium">“{item.text}”</span>
      {after}
    </span>
  )
}

export function NativeChatSentAnnotations({ items }: { items?: readonly NativeChatAnnotation[] }) {
  const t = useTranslate()
  if (!items?.length) {
    return null
  }
  return (
    <div className="my-1 min-w-0 space-y-1">
      {items.map((item, index) => (
        <div
          key={item.id}
          data-sent-annotation={item.id}
          className="min-w-0 border-l-2 border-border pl-2"
        >
          <details>
            <summary className="flex min-w-0 items-center gap-1.5 rounded-sm hover:bg-accent">
              <Quote className="size-3 shrink-0 text-muted-foreground" aria-hidden />
              {items.length > 1 ? (
                <span className="text-xs tabular-nums text-muted-foreground">{index + 1}</span>
              ) : null}
              <QuoteLabel item={item} />
            </summary>
            <div className="scrollbar-sleek max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-xs text-muted-foreground">
              {item.text}
              {item.context ? (
                <p className="mt-1">
                  {t('components.native-chat.annotation.context', 'Included context')} ·{' '}
                  {item.context}
                </p>
              ) : null}
            </div>
          </details>
          {item.annotation ? (
            <p className="whitespace-pre-wrap break-words text-sm">{item.annotation}</p>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export function NativeChatAnnotationList({
  scope,
  disabled
}: {
  scope: string
  disabled: boolean
}) {
  const items = useDraftAnnotations(scope)
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<string>()
  const [editing, setEditing] = useState<string>()
  const t = useTranslate()
  useNativeChatAnnotationHighlights(ref, items, editing ?? active)
  if (!items?.length) {
    return null
  }
  return (
    <div
      ref={ref}
      className="scrollbar-sleek mb-1 max-h-32 w-full min-w-0 overflow-y-auto border-b border-border pb-1"
    >
      {items.map((item, index) => {
        const source = item.source
        return (
          <div
            key={item.id}
            className="flex min-w-0 items-center gap-1 rounded-md px-1 hover:bg-accent"
            onMouseEnter={() => setActive(item.id)}
            onMouseLeave={() => setActive(undefined)}
          >
            {'messageId' in source ? (
              <Button
                size="icon-xs"
                variant="ghost-inset"
                aria-label={t('components.native-chat.annotation.jump', 'Go to quoted message')}
                onClick={(event) =>
                  requestNativeChatMessageReveal(
                    event.currentTarget,
                    { messageId: source.messageId, annotation: item },
                    {
                      probe: false,
                      focus: true
                    }
                  )
                }
              >
                <ArrowUpRight />
              </Button>
            ) : (
              <Quote className="mx-1.5 size-3 text-muted-foreground" aria-hidden />
            )}
            <Popover
              open={editing === item.id}
              onOpenChange={(open) => setEditing(open ? item.id : undefined)}
            >
              <PopoverTrigger asChild>
                <Button
                  disabled={disabled}
                  size="xs"
                  variant="ghost-inset"
                  className="h-auto min-w-0 flex-1 justify-start text-left"
                  aria-label={t('components.native-chat.annotation.edit', 'Edit quote {{number}}', {
                    number: index + 1
                  })}
                >
                  <span className="block min-w-0 py-1 font-normal">
                    <QuoteLabel item={item} />
                    {item.annotation ? (
                      <span className="block truncate text-sm text-foreground">
                        {item.annotation}
                      </span>
                    ) : null}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                tone="panel"
                align="start"
                side="top"
                collisionPadding={8}
                onOpenAutoFocus={(event) => {
                  const input =
                    event.target instanceof HTMLElement
                      ? event.target.querySelector('textarea')
                      : null
                  if (input) {
                    event.preventDefault()
                    input.focus({ preventScroll: true })
                  }
                }}
              >
                <NativeChatAnnotationEditor
                  editing
                  text={item.text}
                  context={item.context}
                  comment={item.annotation}
                  cancel={() => setEditing(undefined)}
                  save={(comment) => {
                    changeDraftAnnotation(scope, item, comment)
                    setEditing(undefined)
                  }}
                />
              </PopoverContent>
            </Popover>
            <Button
              disabled={disabled}
              size="icon-xs"
              variant="ghost-inset"
              aria-label={t('components.native-chat.annotation.remove', 'Remove quote {{number}}', {
                number: index + 1
              })}
              onClick={() => changeDraftAnnotation(scope, item)}
            >
              <X />
            </Button>
          </div>
        )
      })}
    </div>
  )
}
