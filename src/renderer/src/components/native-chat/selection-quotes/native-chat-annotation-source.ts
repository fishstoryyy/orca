import { fencedCode } from '../../editor/contextual-copy/selection-copy'
import { annotationContentOffsets } from './native-chat-annotation-range'
import {
  sliceAtCodeUnitLimit,
  sliceTailAtCodeUnitLimit
} from '../../../../../shared/text/surrogate-safe-text-slice'
import type { NativeChatAnnotation } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import { serializeVisibleRangeText } from '../../../../../shared/markdown/markdown-math-selection'
import { selectedTextEdges } from '../../../../../shared/native-chat/input/quotes/selection-edge-walker'

export function chatAnnotationSource(
  range: Range,
  text: string,
  messageText: string | null = null
): Omit<NativeChatAnnotation, 'id'> | null {
  const edges = selectedTextEdges(range)
  const first = edges?.first.parentElement
  const root = first?.closest<HTMLElement>('[data-native-chat-quote-source]')
  const messageId = root?.dataset.nativeChatFindEntry
  if (
    !root ||
    !messageId ||
    !edges ||
    !root.contains(edges.last) ||
    !root.contains(range.startContainer)
  ) {
    return null
  }
  const before = range.cloneRange()
  before.selectNodeContents(root)
  before.setEnd(range.startContainer, range.startOffset)
  const raw = range.toString()
  const startOffset = before.toString().length + raw.length - raw.trimStart().length
  const endOffset = startOffset + raw.trim().length
  if (endOffset <= startOffset) {
    return null
  }
  const turnId = root.closest<HTMLElement>('[data-quote-turn]')?.dataset.quoteTurn
  const kind = root.closest('[data-native-chat-message-author="user"]') ? 'user' : 'assistant'
  const block = first?.closest<HTMLElement>('p,li,pre,td,th,blockquote,h1,h2,h3,h4,h5,h6')
  const context =
    block && root.contains(block) && text.length <= 480
      ? selectionContext(root, block, edges.last, range, text, messageText)
      : undefined
  const contentOffsets = annotationContentOffsets(root, startOffset, endOffset)
  return {
    text,
    context,
    source: { kind, messageId, turnId, startOffset, endOffset, contentOffsets }
  }
}

function visibleText(element: Element, root: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return serializeVisibleRangeText(range, root)
}

// Restore only contiguous lines verified against the selection. Never import hidden link targets.
function originalPassage(markdown: string | null, visible: string) {
  if (!markdown || !visible || visible.length > 480 || markdown.length > 100000) {
    return undefined
  }
  const selected = visible
    .split(/\r?\n/u)
    .map((line) => line.trim().replace(/^(?:[-+*]|\d+[.)])\s+/u, ''))
    .filter(Boolean)
  if (!selected.length || selected.length > 16) {
    return undefined
  }
  const lines = markdown.split(/\r?\n/u)
  let match: string | undefined
  const plain = lines.map((line) =>
    line.length > 540
      ? null
      : line
          .trim()
          .replace(/^(?:[-+*]|\d+[.)]|#{1,6})\s+/u, '')
          .replace(/(\*\*|__|`|~~|\*)(.+?)\1/gu, '$2')
  )
  for (const [index, first] of plain.entries()) {
    if (first !== selected[0]) {
      continue
    }
    let end = index
    for (let i = 1; i < selected.length; i++) {
      end++
      if (plain[end] === '') {
        end++
      }
      if (plain[end] !== selected[i]) {
        end = -1
        break
      }
    }
    if (end === -1) {
      continue
    }
    const excerpt = lines
      .slice(index, end + 1)
      .join('\n')
      .trim()
    if (match !== undefined && match !== excerpt) {
      return undefined
    }
    match = excerpt
  }
  return match !== visible ? match : undefined
}

function selectionContext(
  root: HTMLElement,
  block: HTMLElement,
  last: Text,
  range: Range,
  text: string,
  markdown: string | null
) {
  const cell = block.closest('td,th')
  const row = cell?.closest('tr')
  if (cell instanceof HTMLTableCellElement && row && row.contains(last) && root.contains(row)) {
    const header = row.closest('table')?.tHead?.rows[0]
    const selected = Array.from(row.cells).filter((column) => range.intersectsNode(column))
    const columns = cell.cellIndex > 0 && row.cells[0] ? [row.cells[0], ...selected] : selected
    const values = columns.map((column) => visibleText(column, root).trim())
    const labels =
      header && header !== row
        ? columns.map((column) => {
            const label = header.cells[column.cellIndex]
            return label ? visibleText(label, root).trim() : ''
          })
        : []
    const context = [labels, values]
      .filter((fields) => fields.length)
      .map((fields) => fields.join(' | '))
      .join('\n')
    if (context && context.length <= 480 && context !== text) {
      return context
    }
  }
  if (!block.contains(last)) {
    return originalPassage(markdown, text)
  }
  const visible = visibleText(block, root)
  const words = visible.trim()
  if (block.tagName === 'PRE' && words === text) {
    const language = block
      .closest('[data-native-chat-code-block]')
      ?.querySelector<HTMLElement>('[data-code-language]')?.dataset.codeLanguage
    return fencedCode(visible, language && /^[a-z0-9#+.-]{1,32}$/iu.test(language) ? language : '')
  }
  const unique = words.includes(text) && words.indexOf(text) === words.lastIndexOf(text)
  if (unique && block.tagName !== 'PRE' && (words === text || words.length <= 200)) {
    const line = originalPassage(markdown, words)
    if (line && (words === text || line.includes(text))) {
      return line
    }
  }
  if (words === text && text.length < 80 && !cell && block.tagName !== 'PRE') {
    const adjacent = block.nextElementSibling ?? block.previousElementSibling
    if (adjacent && root.contains(adjacent) && adjacent.matches('p,li,h1,h2,h3,h4,h5,h6')) {
      const other = visibleText(adjacent, root).trim()
      if (other && !other.includes(text)) {
        return adjacent === block.nextElementSibling
          ? `${text}\n${sliceAtCodeUnitLimit(other, 100)}`
          : `${sliceTailAtCodeUnitLimit(other, 100)}\n${text}`
      }
    }
  }
  if (!words || words === text || text.length >= 160) {
    return undefined
  }
  let start = visible.indexOf(text)
  if (start === -1) {
    return undefined
  }
  if (!unique) {
    if (!block.contains(range.startContainer)) {
      return undefined
    }
    const prefix = range.cloneRange()
    prefix.selectNodeContents(block)
    prefix.setEnd(range.startContainer, range.startOffset)
    const raw = range.toString()
    start = prefix.toString().length + raw.length - raw.trimStart().length
    if (!visible.startsWith(text, start)) {
      return undefined
    }
  }
  const left = visible.slice(0, start)
  const right = visible.slice(start + text.length)
  const previous = left.lastIndexOf(text)
  const next = right.indexOf(text)
  const before = sliceTailAtCodeUnitLimit(
    previous === -1 ? left : left.slice(previous + text.length).replace(/^[.!?。！？]\s*/u, ''),
    96
  )
  const after = sliceAtCodeUnitLimit(
    next === -1 ? right : right.slice(0, next).replace(/([.!?。！？])\s[\s\S]*$/u, '$1'),
    96
  )
  const context = `${before}${text}${after}`
  return context.trim() === text ? undefined : context
}
