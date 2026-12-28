import { useId, useRef, useState } from 'react'
import { ArrowUpRight, Quote, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { requestNativeChatMessageReveal } from '../composer/reply/native-chat-reply-context'
import { changeDraftAnnotation, useDraftAnnotations } from './native-chat-annotation-draft'
import { NativeChatAnnotationEditor } from './NativeChatAnnotationEditor'
import { useNativeChatAnnotationHighlights } from './use-native-chat-annotation-highlights'
import { useNativeChatClippedLine } from '../queue/use-native-chat-clipped-line'
import { QueuedMessageExpandToggle } from '../queue/NativeChatQueuedMessageExpandToggle'

function QuoteText({ item }: { item: NativeChatAnnotation }) {
  return (
    <>
      {'label' in item.source ? <>{item.source.label} · </> : null}
      <span className="font-medium">“{item.text}”</span>
    </>
  )
}

function SentQuote({ item, number }: { item: NativeChatAnnotation; number?: number }) {
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const [clipped, measure] = useNativeChatClippedLine(false)
  return (
    <div className="flex min-w-0 items-baseline gap-1.5 text-xs text-muted-foreground">
      <Quote className="size-3 shrink-0 self-start mt-0.5" aria-hidden />
      {number ? <span className="tabular-nums">{number}</span> : null}
      <span
        id={id}
        ref={expanded ? undefined : measure}
        className={
          expanded
            ? 'scrollbar-sleek min-w-0 max-h-48 overflow-y-auto whitespace-pre-wrap break-words'
            : 'truncate'
        }
      >
        <QuoteText item={item} />
      </span>
      {clipped || item.text.includes('\n') ? (
        <QueuedMessageExpandToggle
          expanded={expanded}
          controls={id}
          onToggle={() => setExpanded(!expanded)}
        />
      ) : null}
    </div>
  )
}

export function NativeChatSentAnnotations({ items }: { items?: readonly NativeChatAnnotation[] }) {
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
          <SentQuote item={item} number={items.length > 1 ? index + 1 : undefined} />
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
                    <span className="block truncate text-xs text-muted-foreground">
                      <QuoteText item={item} />
                    </span>
                    {item.annotation ? (
                      <span className="block truncate text-sm text-foreground">
                        {item.annotation}
                      </span>
                    ) : null}
                  </span>
                </Button>
              </PopoverTrigger>
              <NativeChatAnnotationEditor
                editing
                text={item.text}
                comment={item.annotation}
                cancel={() => setEditing(undefined)}
                save={(comment) => {
                  changeDraftAnnotation(scope, item, comment)
                  setEditing(undefined)
                }}
              />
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
