import { annotationContextText, uniqueOffset } from './native-chat-annotation-range'
import { createContext, useContext, useMemo, type ElementType } from 'react'
import { NativeChatDisclosureContext } from '../messages/disclosure/native-chat-disclosure-store'
import type { Element as HastElement, ElementContent, Root } from 'hast'
import type { CommentMarkdownExtension } from '@/components/comment-markdown/CommentMarkdown'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger, HoverCardContent } from '@/components/ui/hover-card'
import { Quote } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import {
  ANNOTATION_MARKER,
  annotationMarkers,
  plainReferenceLabel,
  resolveAnnotationReference,
  type AnnotationBatch,
  type AnnotationReference
} from '../../../../../shared/native-chat/input/quotes/native-chat-annotation-references'
import { requestNativeChatMessageReveal } from '../composer/reply/native-chat-reply-context'

export const AnswerAnnotations = createContext<readonly AnnotationBatch[]>([])

function Reference({ reference }: { reference: AnnotationReference }) {
  const t = useTranslate()
  const { index, item, messageId } = reference
  const disclosure = useContext(NativeChatDisclosureContext)
  const context = annotationContextText(item)
  const at = context ? uniqueOffset(context, item.text) : undefined
  const label = t('components.native-chat.annotation.reference', 'Quote {{number}}', {
    number: index
  })
  return (
    <HoverCard openDelay={180} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Button
          type="button"
          size="inlineChip"
          variant="secondary"
          className="max-w-full align-baseline"
          data-native-chat-annotation-ref={index}
          aria-label={`${label} · ${item.annotation || item.text}`}
          onClick={(event) => {
            const origin = event.currentTarget
            const source = item.source
            if (source.kind === 'user') {
              disclosure?.write(`user-message:${source.messageId}`, true)
            }
            if (
              'messageId' in source &&
              requestNativeChatMessageReveal(
                origin,
                { messageId: source.messageId, annotation: item },
                { probe: false, focus: true }
              )
            ) {
              return
            }
            requestNativeChatMessageReveal(
              origin,
              { messageId, annotation: item },
              { probe: false, focus: true }
            )
          }}
        >
          <Quote className="size-3 shrink-0" aria-hidden />
          <span className="text-xs tabular-nums">{index}</span>
          {item.annotation ? (
            <span className="max-w-64 truncate text-xs">{item.annotation}</span>
          ) : null}
        </Button>
      </HoverCardTrigger>
      <HoverCardContent
        variant="row-details"
        className="max-w-[calc(100vw-1rem)]"
        collisionPadding={8}
        side="top"
      >
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground">
            {label}
            {'label' in item.source ? ` · ${item.source.label}` : null}
          </div>
          <div className="scrollbar-sleek max-h-40 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-border pl-2 text-sm">
            {at !== undefined && context ? (
              <>
                {context.slice(0, at)}
                <span className="font-semibold underline underline-offset-2">{item.text}</span>
                {context.slice(at + item.text.length)}
              </>
            ) : (
              item.text
            )}
          </div>
          {item.annotation ? (
            <div className="whitespace-pre-wrap break-words text-sm font-medium">
              {item.annotation}
            </div>
          ) : null}
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

// Only text in sanitized prose can create a reference. Never trust attributes supplied by Markdown.
const references = new WeakMap<HastElement, AnnotationReference>()
function linkReferences(parent: Root | HastElement, batches: readonly AnnotationBatch[]) {
  for (let i = 0; i < parent.children.length; i++) {
    const node = parent.children[i]!
    if (
      node.type === 'element' &&
      !['pre', 'code', 'kbd', 'a', 'button', 'svg', 'math'].includes(node.tagName)
    ) {
      linkReferences(node, batches)
    }
    if (node.type !== 'text' || !node.value.includes(ANNOTATION_MARKER)) {
      continue
    }
    const parts: ElementContent[] = []
    let at = 0
    for (const match of annotationMarkers(node.value)) {
      const ref = resolveAnnotationReference(match[1]!, batches)
      if (match.index > at) {
        parts.push({ type: 'text', value: node.value.slice(at, match.index) })
      }
      if (ref) {
        const span: HastElement = { type: 'element', tagName: 'span', properties: {}, children: [] }
        references.set(span, ref)
        parts.push(span)
      } else {
        const label = plainReferenceLabel(match[1]!)
        if (label) {
          parts.push({ type: 'text', value: label })
        }
      }
      at = match.index + match[0].length
    }
    if (!at) {
      continue
    }
    if (at < node.value.length) {
      parts.push({ type: 'text', value: node.value.slice(at) })
    }
    parent.children.splice(i, 1, ...parts)
    i += parts.length - 1
  }
}

function withReferences(
  base: CommentMarkdownExtension,
  batches: readonly AnnotationBatch[]
): CommentMarkdownExtension {
  const Span: ElementType = base.components.span ?? 'span'
  return {
    ...base,
    rehypePlugins: [
      ...(base.rehypePlugins ?? []),
      () => (tree: Root) => linkReferences(tree, batches)
    ],
    components: {
      ...base.components,
      span: ({ node, ...props }) => {
        const reference = node && references.get(node)
        return reference ? <Reference reference={reference} /> : <Span {...props} />
      }
    }
  }
}

export function useAnswerReferences(
  base: CommentMarkdownExtension,
  messageId: string | undefined,
  content: string
) {
  const enabled = !!messageId && content.includes(ANNOTATION_MARKER)
  const batches = useContext(AnswerAnnotations)
  return useMemo(() => (enabled ? withReferences(base, batches) : base), [base, batches, enabled])
}
