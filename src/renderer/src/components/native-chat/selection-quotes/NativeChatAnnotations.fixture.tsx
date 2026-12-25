import { useRef, useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatSelectionQuote } from './NativeChatSelectionQuote'
import { NativeChatComposer } from '../composer/NativeChatComposer'
import type { NativeChatComposerHandle } from '../composer/native-chat-composer-types'
import { NativeChatMarkdown } from '../markdown/NativeChatMarkdown'
import { NativeChatSentAnnotations } from './NativeChatAnnotations'
import { splitNativeChatAnnotations } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'

function AnnotationScene() {
  const root = useRef<HTMLDivElement>(null)
  const composer = useRef<NativeChatComposerHandle>(null)
  const [sent, setSent] = useState('')
  const { annotations, text } = splitNativeChatAnnotations(sent)
  return (
    <div data-native-chat-root="" ref={root} className="native-chat-appearance space-y-4">
      <div data-native-chat-scroll="" className="pt-52">
        <div data-quote-turn="t1" data-native-chat-message-author="agent">
          <NativeChatMarkdown
            data-native-chat-find-entry="m1"
            data-native-chat-quote-source=""
            content="If a status check times out, **retry twice**. If a payment times out, **retry twice**."
            variant="document"
            className="text-sm"
          />
        </div>
      </div>
      {sent ? (
        <div data-sent={sent}>
          <NativeChatSentAnnotations items={annotations} />
          {text}
        </div>
      ) : null}
      <NativeChatSelectionQuote enabled composerRef={composer} rootRef={root} />
      <NativeChatComposer
        ref={composer}
        terminalTabId="annotation-fixture"
        paneKey="fixture:quote"
        targetPtyId={null}
        agent="codex"
        recallSource={{
          messages: sent
            ? [
                {
                  id: 'sample',
                  role: 'user',
                  source: 'transcript',
                  timestamp: 1,
                  blocks: [{ type: 'text', text: sent }]
                }
              ]
            : []
        }}
        structuredTransport={{
          capturePresentation: () => () => true,
          send: (message) => {
            setSent(message)
            return true
          },
          dispatchCommand: async () => ({ handled: false, accepted: false, error: null }),
          optionsSurface: {
            getSnapshot: () => [],
            setOption: async () => ({ snapshot: [] }),
            invokeAction: async () => ({ snapshot: [] }),
            subscribe: () => () => {}
          },
          optionSnapshot: [],
          onError: () => {},
          runtime: 'local',
          sessionId: 'fixture-quote',
          runtimeEnvironmentId: null
        }}
      />
    </div>
  )
}
export const selection = defineFixture({ width: 540, render: () => <AnnotationScene /> })
