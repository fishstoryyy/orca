import { nativeChatReplyQuoteOf } from '#shared/native-chat/input/quotes/native-chat-reply-quote'
import {
  splitNativeChatAnnotations,
  type NativeChatAnnotation
} from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { NativeChatSentAnnotations } from '../selection-quotes/NativeChatAnnotations'
import {
  NATIVE_CHAT_UNKERNED_CSS,
  nativeChatTextHasUnkernedRun
} from '@/components/native-chat/composer/editor/native-chat-unkerned-runs'
import {
  NativeChatReplyQuoteFull,
  type NativeChatReplyQuote
} from '../composer/reply/NativeChatReplyQuoteChip'

/** An opened queued card: the user's words first, then a reply's whole quote, muted. */
export function QueuedMessageFullText({
  annotations,
  id,
  line: text,
  replyQuote: quote
}: {
  annotations?: readonly NativeChatAnnotation[]
  id: string
  line: string
  replyQuote: NativeChatReplyQuote | null
}): React.JSX.Element {
  return (
    <div id={id} className="scrollbar-sleek mt-1 max-h-60 overflow-y-auto">
      <NativeChatSentAnnotations items={annotations} />
      {text ? (
        <p
          className="whitespace-pre-wrap break-words text-sm text-foreground"
          style={nativeChatTextHasUnkernedRun(text) ? NATIVE_CHAT_UNKERNED_CSS : undefined}
        >
          {text}
        </p>
      ) : null}
      {quote ? <NativeChatReplyQuoteFull quote={quote} /> : null}
    </div>
  )
}

export function queuedMessageTextParts(raw: string) {
  const { text: cardText, annotations } = splitNativeChatAnnotations(raw)
  // A reply's card leads with the user's own words; its quote sits under them, muted, and opens
  // in full so the user can check what the agent will read.
  const replyQuote = nativeChatReplyQuoteOf(cardText)
  const line = replyQuote ? replyQuote.rest.trim() : cardText
  const preview = annotations
    ? [line, ...annotations.map((item) => item.annotation || item.text)].filter(Boolean).join(' · ')
    : line
  return { line, replyQuote, annotations, preview }
}
