import { useGetChat } from '@/shared/api/generated/request-chat/request-chat';

const REFRESH_MS = 3000;
const WRITING_MS = 300;

/** 다른 사람도 이야기할 수 있어서 계속 다시 받고, 에이전트가 답이나 PRD를 쓰는 동안은 더 자주 받아요. */
export const useChat = (requestId: string) =>
  useGetChat(requestId, {
    query: {
      refetchInterval: ({ state: { data } }) =>
        data?.replyingSince || data?.writingPrdSince ? WRITING_MS : REFRESH_MS,
    },
  });
