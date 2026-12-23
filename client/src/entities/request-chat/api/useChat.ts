import { useGetChat } from '@/shared/api/generated/request-chat/request-chat';

const WRITING_MS = 300;

/** 에이전트가 답을 쓰는 동안은 쓴 만큼 이어서 받아요. */
export const useChat = (requestId: string) =>
  useGetChat(requestId, {
    query: { refetchInterval: ({ state }) => state.data?.state === 'replying' && WRITING_MS },
  });
