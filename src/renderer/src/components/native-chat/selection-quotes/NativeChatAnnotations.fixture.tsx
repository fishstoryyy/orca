import { useRef, useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import {
  useNativeChatContextMenu,
  emptyNativeChatContextMenuActions
} from '../pane/actions/use-native-chat-context-menu'
import { NativeChatComposer } from '../composer/NativeChatComposer'
import type { NativeChatComposerHandle } from '@/store/native-chat/mounted-composers/native-chat-composer-handle'
import { NativeChatMarkdown } from '../markdown/NativeChatMarkdown'
import { NativeChatSentAnnotations } from './NativeChatAnnotations'
import { splitNativeChatAnnotations } from '../../../../../shared/native-chat/input/quotes/native-chat-annotations'

const sample =
  'If a status check times out, **retry twice**. If a payment times out, **retry twice**.\n\n- **Resume in Worktree** opens a terminal.\n- **Resume in New Chat** opens the conversation in chat.\n\n| Task | Local | Remote |\n| --- | --- | --- |\n| Retry | Allowed | Allowed |\n\n```js\nif (pending) {\n  retry()\n}\n```'

function AnnotationScene() {
  const root = useRef<HTMLDivElement>(null)
  const composer = useRef<NativeChatComposerHandle>(null)
  const menu = useNativeChatContextMenu({
    rootRef: root,
    composerRef: composer,
    showTerminalPaneActions: false,
    actions: { ...emptyNativeChatContextMenuActions, onPaste: () => {} },
    messageListRef: { current: { messageCopyText: () => sample } }
  })
  const [sent, setSent] = useState('')
  const { annotations, text } = splitNativeChatAnnotations(sent)
  return (
    <div
      data-native-chat-root=""
      ref={root}
      onContextMenuCapture={menu.onContextMenuCapture}
      onPointerDownCapture={menu.onPointerDownCapture}
      className="native-chat-appearance space-y-4"
    >
      <div data-native-chat-scroll="" className="pt-52">
        <div
          data-native-chat-message-id="m1"
          data-quote-turn="t1"
          data-native-chat-message-author="agent"
        >
          <NativeChatMarkdown
            data-native-chat-find-entry="m1"
            data-native-chat-quote-source=""
            content={sample}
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
      {menu.menu}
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
