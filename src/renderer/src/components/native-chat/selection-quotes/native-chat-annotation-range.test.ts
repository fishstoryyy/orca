// @vitest-environment happy-dom
import { expect, it } from 'vitest'
import { annotationRange, chatAnnotationSource } from './native-chat-annotation-range'
import { withNativeChatAnnotations } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'

it('anchors a repeated selection across toolbar and separator changes without sending neighboring text', () => {
  const host = document.createElement('div')
  host.dataset.nativeChatQuoteSource = ''
  host.dataset.nativeChatFindEntry = 'm'
  host.innerHTML = '<p>retry</p><button>Copy</button>\n<p>private retry</p>'
  const target = host.lastElementChild!.firstChild!
  const range = document.createRange()
  range.setStart(target, 8)
  range.setEnd(target, 13)
  const selection = chatAnnotationSource(range, 'retry')!
  expect(selection.source).toMatchObject({
    messageId: 'm',
    startOffset: 18,
    endOffset: 23,
    contentOffsets: { startOffset: 14, endOffset: 19 },
    bodyOffsets: { startOffset: 13, endOffset: 18 }
  })
  const item = { ...selection, id: 'b' }
  expect(withNativeChatAnnotations('', [item])).not.toContain('private')
  host.querySelector('button')!.textContent = 'Copy snippet'
  host.querySelector('button')!.nextSibling!.textContent = '\n\n'
  expect(annotationRange(host, item)?.startContainer).toBe(target)
  host.prepend(document.createTextNode('new preface '))
  expect(annotationRange(host, item)).toBeNull()
})
