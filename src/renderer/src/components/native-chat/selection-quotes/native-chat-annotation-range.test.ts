// @vitest-environment happy-dom
import { expect, it } from 'vitest'
import { annotationRange, annotationContentOffsets } from './native-chat-annotation-range'

it('relocates repeated words after the controls change without guessing between identical passages', () => {
  const host = document.createElement('div')
  host.innerHTML = '<p>retry</p><button>Copy</button><p>retry</p>'
  const contentOffsets = annotationContentOffsets(host, 9, 14)
  expect(contentOffsets).toEqual({ startOffset: 5, endOffset: 10 })
  const source = {
    kind: 'assistant' as const,
    messageId: 'm',
    startOffset: 9,
    endOffset: 14,
    contentOffsets
  }
  const item = { id: 'b', source, text: 'retry' }
  host.querySelector('button')!.textContent = 'Copy snippet'
  expect(annotationRange(host, item)?.startContainer).toBe(host.lastElementChild!.firstChild)
  host.prepend(document.createTextNode('new preface '))
  expect(annotationRange(host, item)).toBeNull()
})
