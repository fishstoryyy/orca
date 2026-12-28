import { readableNativeChatAnnotations } from '../../../../../../src/shared/native-chat/input/quotes/native-chat-annotations'
import { readableAnnotationReferences } from '../../../../../../src/shared/native-chat/input/quotes/native-chat-annotation-references'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import { agentMessageTranscriptText } from '../../../../../../src/shared/agent-session/view/messages/agent-message-display-text'
import { nativeChatMessageCopyText } from '../../../../../../src/shared/native-chat/transcript/messages/native-chat-message-copy-text'

export function mobileNativeChatDisplayCopyText(
  message: NativeChatMessage,
  /** The reader's words for a reply that is only the quiet marker. */
  nothingToReport?: string
): string {
  if (message.role === 'user' && message.from) {
    return agentMessageTranscriptText(message.blocks, message.from, message.shortened)
  }
  const text = nativeChatMessageCopyText(message, { nothingToReport })
  if (message.role === 'assistant') {
    return readableAnnotationReferences(text)
  }
  return message.role === 'user' && !message.asker ? readableNativeChatAnnotations(text) : text
}
