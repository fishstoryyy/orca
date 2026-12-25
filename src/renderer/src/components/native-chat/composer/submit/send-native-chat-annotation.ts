import {
  withNativeChatAnnotations,
  type NativeChatAnnotation
} from '../../../../../../shared/native-chat/input/quotes/native-chat-annotations'
import type { AgentType } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import type { NativeChatStructuredComposerTransport } from './native-chat-structured-composer-transport'
import {
  dispatchNativeChatStructuredComposerText,
  nativeChatStructuredSendFailureNotice
} from './native-chat-structured-composer-dispatch'
import { completeNativeChatStructuredUserAction } from './native-chat-structured-user-action'

// Standalone submissions never take custody of the current draft, its reply or its uploads.
export async function sendNativeChatAnnotation(
  item: NativeChatAnnotation,
  agent: AgentType,
  transport: NativeChatStructuredComposerTransport | undefined,
  sendPty: (input: { text: string }) => boolean
) {
  if (!item.text.trim()) {
    return false
  }
  const text = withNativeChatAnnotations('', [item])
  if (!transport) {
    return sendPty({ text })
  }
  if (transport.sendBlockedReason || transport.sendOut) {
    if (transport.sendBlockedReason) {
      transport.onError(transport.sendBlockedReason)
    }
    return false
  }
  const reveal = transport.captureAdmittedReveal?.() ?? transport.onSubmitted
  const targetSelection = transport.harnessSwitch?.targetSelection
  try {
    const result = await dispatchNativeChatStructuredComposerText(
      transport,
      text,
      [],
      [],
      targetSelection ? { targetSelection } : {}
    )
    transport.onError(result.error)
    if (result.accepted) {
      completeNativeChatStructuredUserAction(
        agent,
        transport,
        result.revealsTranscript ? reveal : undefined
      )
    }
    return result.accepted
  } catch (error) {
    const notice = nativeChatStructuredSendFailureNotice(agent, false, error)
    transport.onError(notice.text, { errorText: notice.errorText })
    return false
  }
}
