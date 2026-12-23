import {
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useExternalStoreRuntime,
} from '@assistant-ui/react';
import type { AppendMessage, ThreadMessageLike } from '@assistant-ui/react';
import { MarkdownTextPrimitive } from '@assistant-ui/react-markdown';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp } from 'lucide-react';
import remarkGfm from 'remark-gfm';
import type { ChatMessage, RequestChat } from '@/entities/request-chat';
import {
  getGetChatQueryKey,
  usePostChatMessage,
  usePostChatReply,
} from '@/shared/api/generated/request-chat/request-chat';
import { UI } from '@/shared/config/ui';

const ROLES = { person: 'user', agent: 'assistant' } as const;

const convertMessage = ({ author, text }: ChatMessage, index: number): ThreadMessageLike => ({
  id: String(index),
  role: ROLES[author],
  content: text,
});

/**
 * 요청을 두고 에이전트와 이야기해요.
 *
 * 대화는 서버가 들고 있어서 assistant-ui의 ExternalStoreRuntime에 받은 그대로 넘겨요. 모양은 assistant-ui의
 * Thread를 따랐어요.
 */
export function Chat({ requestId, chat }: { requestId: string; chat: RequestChat }) {
  const client = useQueryClient();
  const mutation = {
    onSuccess: (next: RequestChat) => client.setQueryData(getGetChatQueryKey(requestId), next),
  };
  const say = usePostChatMessage({ mutation });
  const ask = usePostChatReply({ mutation });
  const runtime = useExternalStoreRuntime({
    messages: chat.messages,
    convertMessage,
    isRunning: chat.state === 'replying',
    onNew: async ({ content }: AppendMessage) => {
      const text = content.map((part) => (part.type === 'text' ? part.text : '')).join('');
      await say.mutateAsync({ id: requestId, data: { text } });
    },
  });
  const error = say.error ?? ask.error;
  const askButton = (
    <button
      className="fm-button fm-primary"
      disabled={ask.isPending}
      onClick={() => ask.mutate({ id: requestId })}
    >
      {chat.state === 'new' ? UI.chat.start : UI.chat.retry}
    </button>
  );
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root className="chat">
        <ThreadPrimitive.Viewport className="chat-viewport">
          {chat.state === 'new' && (
            <div className="chat-notice">
              <p>{UI.chat.welcome}</p>
              {chat.problem && <p role="alert">{chat.problem}</p>}
              {askButton}
            </div>
          )}
          <ThreadPrimitive.Messages>
            {({ message }) => (message.role === 'user' ? <PersonMessage /> : <AgentMessage />)}
          </ThreadPrimitive.Messages>
          {chat.writingPrd && (
            <p role="status" className="fm-muted">
              {UI.chat.writingPrd}
            </p>
          )}
          {chat.state === 'stopped' && (
            <div className="chat-notice">
              <p role="alert">{chat.problem ?? UI.chat.stopped}</p>
              {askButton}
            </div>
          )}
          <ThreadPrimitive.ViewportFooter className="chat-footer">
            <ThreadPrimitive.ScrollToBottom className="fm-button chat-down" aria-label={UI.chat.down}>
              <ArrowDown size={16} />
            </ThreadPrimitive.ScrollToBottom>
            {error instanceof Error && <p role="alert">{error.message}</p>}
            <ComposerPrimitive.Root className="chat-composer">
              <ComposerPrimitive.Input
                autoFocus
                rows={1}
                aria-label={UI.chat.input}
                placeholder={UI.chat.placeholder}
              />
              <ComposerPrimitive.Send className="fm-button fm-primary" aria-label={UI.chat.send}>
                <ArrowUp size={16} />
              </ComposerPrimitive.Send>
            </ComposerPrimitive.Root>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

function PersonMessage() {
  return (
    <MessagePrimitive.Root className="chat-person">
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  );
}

function AgentMessage() {
  return (
    <MessagePrimitive.Root className="chat-agent">
      <MessagePrimitive.Parts components={{ Text: Markdown }} />
      <AuiIf condition={({ message }) => message.parts.length === 0}>
        <p className="fm-muted">{UI.chat.thinking}</p>
      </AuiIf>
    </MessagePrimitive.Root>
  );
}

const REMARK = [remarkGfm];

function Markdown() {
  return <MarkdownTextPrimitive remarkPlugins={REMARK} />;
}
