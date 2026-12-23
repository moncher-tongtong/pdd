import { useGetPrd } from '@/shared/api/generated/request-prd/request-prd';

const WRITING_MS = 1000;

/** 대화를 옮겨 적는 동안은 다 적을 때까지 다시 받아요. */
export const usePrd = (requestId: string) =>
  useGetPrd(requestId, {
    query: { refetchInterval: ({ state }) => state.data?.state === 'writing' && WRITING_MS },
  });
