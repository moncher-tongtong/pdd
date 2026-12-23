import { RequestCard, useRequests } from '@/entities/feature-request';
import { useChat } from '@/entities/request-chat';
import { Chat } from '@/features/talk-to-agent';

/** 요청 하나를 옆에 두고 에이전트와 이야기해요. */
export function RequestChatPage({ requestId }: { requestId: string }) {
  const { data: chat, error } = useChat(requestId);
  const { data: requests = [] } = useRequests();
  const request = requests.find(({ id }) => id === requestId);
  return (
    <div className="chat-page">
      {chat && <Chat requestId={requestId} chat={chat} />}
      {error instanceof Error && <p role="alert">{error.message}</p>}
      {request && <RequestCard request={request} />}
    </div>
  );
}
