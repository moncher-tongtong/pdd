import { UI } from '@/shared/config/ui';
import { Working } from '@/shared/ui/Working';
import type { RequestChat } from '../model/types';

/** AI가 답을 쓰거나 그 답을 PRD에 옮겨 적는 동안 보여 줘요. 답을 새로 쓰고 있으면 PRD도 그 뒤에 다시 적어서 답만 알려요. */
export function ChatWork({ chat: { replyingSince, writingPrdSince } }: { chat: RequestChat }) {
  if (replyingSince) return <Working since={replyingSince}>{UI.chat.replying}</Working>;
  return writingPrdSince && <Working since={writingPrdSince}>{UI.chat.writingPrd}</Working>;
}
