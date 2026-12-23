import { X } from 'lucide-react';
import { useChat } from '@/entities/request-chat';
import { Chat } from '@/features/talk-to-agent';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Head } from '@/shared/ui/panel';

/** 요청 목록 옆에서 그 요청을 두고 에이전트와 이야기해요. */
export function ChatPanel({ requestId, label }: { requestId: string; label?: string }) {
  const { data: chat, error } = useChat(requestId);
  return (
    <aside className="panel chat-panel" aria-label={UI.chat.title}>
      <div className="panel-close">
        <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = ROUTES.requests)} />
      </div>
      <Head kicker={UI.chat.title}>{label}</Head>
      {chat && <Chat requestId={requestId} chat={chat} />}
      {error instanceof Error && <p role="alert">{error.message}</p>}
    </aside>
  );
}
