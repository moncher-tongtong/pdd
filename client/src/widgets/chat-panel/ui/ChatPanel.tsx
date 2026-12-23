import { X } from 'lucide-react';
import { useChat } from '@/entities/request-chat';
import { Chat } from '@/features/talk-to-agent';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { Loading } from '@/shared/ui/Loading';
import { Head } from '@/shared/ui/panel';

/** 목록 옆에서 그 요청을 두고 에이전트와 이야기해요. 닫으면 `back` 주소로 가요. */
export function ChatPanel({ requestId, label, back }: { requestId: string; label?: string; back: string }) {
  const { data: chat, error, isPending } = useChat(requestId);
  return (
    <aside className="panel chat-panel" aria-label={UI.chat.title}>
      <div className="panel-close">
        <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = back)} />
      </div>
      <Head kicker={UI.chat.title}>{label}</Head>
      {isPending && <Loading />}
      {chat && <Chat requestId={requestId} chat={chat} />}
      {error instanceof Error && <p role="alert">{error.message}</p>}
    </aside>
  );
}
