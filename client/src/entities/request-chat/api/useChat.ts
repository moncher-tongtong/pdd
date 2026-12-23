import { useGetChat } from '@/shared/api/generated/request-chat/request-chat';

const WRITING_MS = 300;

/** 에이전트가 답이나 PRD를 쓰는 동안은 이어서 받아요. */
export const useChat = (requestId: string) =>
  useGetChat(requestId, {
    query: {
      refetchInterval: ({ state: { data } }) =>
        (data?.state === 'replying' || data?.writingPrd) && WRITING_MS,
    },
  });
