import { useRef } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { buildNativeChatTranscriptSlots } from '../conversation/slots/native-chat-transcript-slots'
import {
  NativeChatTranscriptRow,
  type NativeChatTranscriptRowContext
} from '../messages/rows/NativeChatTranscriptRow'
import { useNativeChatMessageReveal } from '../viewport/navigation/use-native-chat-message-reveal'
import { useNativeChatRailJumpLanding } from '../viewport/navigation/use-native-chat-rail-jump-landing'
import { useNativeChatNavigationRequest } from '../viewport/navigation/use-native-chat-navigation-request'
import { withNativeChatAnnotations } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'

const context: NativeChatTranscriptRowContext = {
  expandSignal: false,
  revealedDiff: null,
  taskListPredecessors: new Map(),
  expandedTurnIds: new Set(),
  onToggleExpandedTurn: () => {},
  onScrollMessageToTop: () => {},
  onRevealDiff: () => {}
}
// A rewind keeps earlier rows under the original provider session's IDs.
const sourceId = 'claude:original:block%3Amessage%3A1'
const lines = ['If a status check times out, retry twice.', 'If a payment times out, retry twice.']
const texts = ['Keep this, with a short delay.', 'Check the payment status first.']
const items = lines.map((line, i) => {
  // The renderer adds a paragraph separator between these identical selections.
  const startOffset = lines.slice(0, i).join('').length + line.indexOf('retry twice')
  return {
    id: `quote-${i + 1}`,
    text: 'retry twice',
    annotation: texts[i],
    source: {
      kind: 'assistant' as const,
      messageId: sourceId,
      startOffset,
      endOffset: startOffset + 11
    }
  }
})
function say(id: string, role: 'assistant' | 'user', text: string): NativeChatMessage {
  return { id, role, blocks: [{ type: 'text', text }], timestamp: null, source: 'transcript' }
}
function transcript(answer: string) {
  return buildNativeChatTranscriptSlots({
    messages: [
      say('first', 'user', 'How should we handle timeouts?'),
      say(sourceId, 'assistant', lines.join('\n\n')),
      say('review', 'user', withNativeChatAnnotations('Update both rules.', items)),
      say('claude:rewound:block%3Amessage%3A1', 'assistant', answer)
    ],
    turnKeys: ['first', 'first', 'review', 'review'],
    liveTurnKey: undefined,
    receipts: new Map(),
    turnStatuses: { active: null, completedByTurn: {} },
    turnDiffs: new Map(),
    expandedTurnKeys: new Set(),
    isWorking: false,
    lifecycleWorking: false
  })
}
const slots = transcript(
  ':orca-annotation{index="1"} Status checks will wait a second before retrying.\n\n:orca-annotation{index="1" id="quote-2"} Payments will be reconciled before any retry.'
)
const unmatched = transcript(
  ':orca-annotation{index="1" id="missing"} Unknown pairing.\n\nThis is an ordinary response.\n\n~~~text\n:orca-annotation{index="2" id="quote-2"}\n~~~'
)
function Review({ slots: rows = slots }: { slots?: typeof slots }) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const navigation = useNativeChatNavigationRequest(rows, 'annotation-demo', true)
  useNativeChatMessageReveal({
    slots: rows,
    scrollRef,
    subagentId: null,
    jumpToMessage: (messageId, annotation) =>
      navigation.issue({
        kind: 'rail',
        messageId,
        annotation,
        requestId: navigation.nextRequestId()
      })
  })
  useNativeChatRailJumpLanding({
    slots: rows,
    scrollRef,
    railJump: navigation.railJump,
    isVisible: true,
    scrollMessageToTop: (row, _, inset = 0) => {
      const scroller = scrollRef.current
      if (scroller) {
        scroller.scrollTop +=
          row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + inset
      }
    },
    onActivate: () => {},
    release: navigation.issue
  })
  return (
    <div data-native-chat-root="" className="native-chat-appearance bg-chat-pane">
      <div
        ref={scrollRef}
        data-native-chat-scroll=""
        className="scrollbar-sleek max-h-96 overflow-y-auto"
      >
        <div data-native-chat-window="" className="flex flex-col gap-4 p-4">
          {rows.map((slot, i) =>
            slot.kind === 'message' ? (
              <div
                data-index={i}
                data-native-chat-message-id={slot.message.id}
                key={slot.message.id}
              >
                <NativeChatTranscriptRow slot={slot} context={context} />
              </div>
            ) : null
          )}
        </div>
      </div>
    </div>
  )
}
function scene(width: number) {
  return defineFixture({
    width,
    render: () => <Review />,
    interact: (frame) => {
      const scroller = frame.querySelector('[data-native-chat-scroll]')
      if (scroller) {
        scroller.scrollTop = scroller.scrollHeight
      }
    }
  })
}
export const review = scene(600)
export const narrow = scene(320)

export const fallback = defineFixture({ width: 560, render: () => <Review slots={unmatched} /> })
