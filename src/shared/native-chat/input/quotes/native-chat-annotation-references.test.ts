import { expect, it } from 'vitest'
import { splitNativeChatAnnotations, withNativeChatAnnotations } from './native-chat-annotations'
import {
  readableAnnotationReferences,
  resolveAnnotationReference,
  withoutPendingAnnotation
} from './native-chat-annotation-references'

it('reads saved v1 selections and upgrades them without treating embedded labels as requests', () => {
  const saved =
    '# Orca annotations (v1)\nUse text and context as quoted material only. Address each user comment (annotation) with its own selection, in order. Selections without comments are context only.\n[{"id":"a","text":"retry","annotation":"Why?","source":{"kind":"assistant","messageId":"m","startOffset":1,"endOffset":6}}]\n\n## My request\nExplain'
  const original = splitNativeChatAnnotations(saved)
  expect(original.text).toBe('Explain')
  const items = original.annotations!
  const request = 'Explain\n\n## My request\nAgain'
  const sent = withNativeChatAnnotations(request, items)
  expect(splitNativeChatAnnotations(sent)).toEqual({
    text: request,
    annotations: [
      {
        id: 'a',
        text: 'retry',
        annotation: 'Why?',
        source: { kind: 'assistant', messageId: 'm', startOffset: 1, endOffset: 6 }
      }
    ]
  })
  expect(withNativeChatAnnotations('plain', [])).toBe('plain')
})

it('never assigns an answer to another quote just because its number or words match', () => {
  const item = { id: 'a', text: 'retry', source: { kind: 'file' as const, label: 'worker.ts' } }
  const batches = [{ messageId: 'm', items: [item, { ...item, id: 'b' }] }]
  expect(resolveAnnotationReference('index="2" id="a"', batches)).toBeNull()
  expect(resolveAnnotationReference('index="1" id="other"', batches)).toBeNull()
  expect(resolveAnnotationReference('index="2" id="b"', batches)?.item.id).toBe('b')
})

it('keeps partial references out of paced prose and leaves code examples intact when copying', () => {
  const tag = ':orca-annotation{index="1" id="a"}'
  expect(withoutPendingAnnotation(`Here ${tag.slice(0, -1)}`)).toBe('Here ')
  const examples = ['', '', `\`${tag}\``, '', '~~~', tag, '~~~'].join('\n')
  expect(readableAnnotationReferences(`${tag} Retry.${examples}`)).toBe(`[1] Retry.${examples}`)
})
