import { expect, it } from 'vitest'
import { splitNativeChatAnnotations, withNativeChatAnnotations } from './native-chat-annotations'
import {
  readableAnnotationReferences,
  resolveAnnotationReference,
  withoutPendingAnnotation
} from './native-chat-annotation-references'

it('round-trips a literal delimiter in a quote and a second request heading in user text', () => {
  const items = [
    {
      id: 'a',
      text: '</selection-annotations>',
      source: { kind: 'file' as const, label: 'worker.ts' }
    }
  ]
  const text = 'Explain\n\n## My request:\nAgain'
  const sent = withNativeChatAnnotations(text, items)
  expect(sent.split('</selection-annotations>')).toHaveLength(2)
  expect(splitNativeChatAnnotations(sent)).toEqual({ text, annotations: items })
  expect(withNativeChatAnnotations(text, [])).toBe(text)
})

it('resolves by id and uses an omitted id only for an unambiguous index', () => {
  const item = { id: 'a', text: 'retry', source: { kind: 'file' as const, label: 'worker.ts' } }
  const batches = [{ messageId: 'm', items: [item, { ...item, id: 'b' }] }]
  expect(resolveAnnotationReference('index="2" id="a"', batches)).toEqual({
    item,
    messageId: 'm',
    index: 1
  })
  expect(resolveAnnotationReference('index="1" id="other"', batches)).toBeNull()
  expect(resolveAnnotationReference('index="2"', batches)?.item.id).toBe('b')
  expect(
    resolveAnnotationReference('index="1"', [
      ...batches,
      { messageId: 'steer', items: [{ ...item, id: 'c' }] }
    ])
  ).toBeNull()
})

it('keeps partial references out of paced prose and leaves code examples intact when copying', () => {
  const tag = ':orca-annotation{index="1" id="a"}'
  expect(withoutPendingAnnotation(`Here ${tag.slice(0, -1)}`)).toBe('Here ')
  const examples = ['', '', `\`${tag}\``, '', '~~~', tag, '~~~'].join('\n')
  expect(readableAnnotationReferences(`${tag} Retry.${examples}`)).toBe(`[1] Retry.${examples}`)
})
