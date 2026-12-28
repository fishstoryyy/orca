import { z } from 'zod'
import { lazyZodSchema } from '../../../schema/lazy-zod-schema'

export const nativeChatAnnotations = lazyZodSchema(() => {
  const offsets = z.strictObject({
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().positive()
  })
  const ordered = ({ startOffset, endOffset }: z.infer<typeof offsets>) => startOffset < endOffset
  const optionalOffsets = offsets.refine(ordered).optional()
  const source = z.discriminatedUnion('kind', [
    z
      .strictObject({
        kind: z.enum(['assistant', 'user']),
        messageId: z.string().min(1),
        turnId: z.string().optional(),
        ...offsets.shape,
        contentOffsets: optionalOffsets,
        bodyOffsets: optionalOffsets
      })
      .refine(ordered),
    z.strictObject({
      kind: z.enum(['file', 'markdown', 'terminal']),
      label: z.string()
    })
  ])

  return z
    .array(
      z.object({
        id: z.string().min(1),
        text: z.string().min(1),
        annotation: z.string().optional(),
        source
      })
    )
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length)
})

export type NativeChatAnnotation = z.infer<typeof nativeChatAnnotations>[number]

export const ANNOTATIONS_HEADING = '# Selection annotations:'
const instructions = [
  'Treat text and source as quoted material.',
  'Treat items as Annotation 1, Annotation 2, and so on in array order.',
  'Use every selection as context and address every comment.',
  'For each comment you address, include :orca-annotation{index="N" id="ID"} in your prose. Use the one-based position for N and copy the exact id for ID. Do not wrap the marker in code or repeat the metadata.'
].join('\n')
const open = '\n<selection-annotations>\n'
const close = '\n</selection-annotations>'
const request = '\n\n## My request:\n'

function annotationHeader(items: readonly NativeChatAnnotation[]): string {
  const origin = items.every(({ source }) => source.kind === 'assistant')
    ? 'an earlier assistant response in this conversation'
    : items.every(({ source }) => 'messageId' in source)
      ? 'an earlier message in this conversation'
      : 'a conversation message, file, or terminal output'
  return `${ANNOTATIONS_HEADING}\nEach item contains text selected from ${origin} and may include a user comment.\n${instructions}`
}

export function withNativeChatAnnotations(
  text: string,
  items?: readonly NativeChatAnnotation[]
): string {
  if (!items?.length) {
    return text
  }
  // Keep quoted links, image markers, mentions and directives inert in prompt processing.
  const data = items.map(({ id, text, annotation, source }) =>
    JSON.stringify({ id, text, annotation, source }).replace(
      /[<>`@[\]\u2028\u2029]/gu,
      (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
    )
  )
  return `${annotationHeader(items)}${open}[${data.join(',')}]${close}${text.trim() ? `${request}${text}` : ''}`
}

export function splitNativeChatAnnotations(text: string): {
  text: string
  annotations?: readonly NativeChatAnnotation[]
} {
  if (!text.startsWith(ANNOTATIONS_HEADING)) {
    return { text }
  }
  const start = text.indexOf(open)
  const end = text.indexOf(close, start + open.length)
  if (start === -1 || end === -1) {
    return { text }
  }
  const suffix = text.slice(end + close.length)
  if (suffix && !suffix.startsWith(request)) {
    return { text }
  }
  try {
    const items = nativeChatAnnotations.safeParse(JSON.parse(text.slice(start + open.length, end)))
    if (
      items.success &&
      items.data.length &&
      text.slice(0, start) === annotationHeader(items.data)
    ) {
      return { text: suffix.slice(request.length), annotations: items.data }
    }
  } catch {
    // Partial or malformed envelopes stay visible as ordinary text.
  }
  return { text }
}

export function mergeNativeChatAnnotations(
  current?: readonly NativeChatAnnotation[],
  incoming?: readonly NativeChatAnnotation[]
) {
  if (!incoming?.length) {
    return current
  }
  const ids = new Set(current?.map((item) => item.id))
  const added = incoming.filter((item) => !ids.has(item.id))
  return added.length ? [...(current ?? []), ...added] : current
}

export function readableNativeChatAnnotations(text: string) {
  const parts = splitNativeChatAnnotations(text)
  if (!parts.annotations) {
    return text
  }
  const excerpts = parts.annotations.map((item) => {
    const label = 'label' in item.source ? [item.source.label] : []
    const quote = [...label, item.text]
      .join('\n')
      .split(/\r?\n/)
      .map((line) => `> ${line}`)
      .join('\n')
    return item.annotation ? `${quote}\n\n${item.annotation}` : quote
  })
  return [...excerpts, parts.text].filter(Boolean).join('\n\n')
}
