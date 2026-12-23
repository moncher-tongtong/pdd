import { useGetPrd } from '@/shared/api/generated/request-prd/request-prd';

const REFRESH_MS = 3000;
const WRITING_MS = 1000;

/** 다른 사람의 이야기도 옮겨 적혀서 계속 다시 받고, 옮겨 적는 동안은 더 자주 받아요. */
export const usePrd = (requestId: string) =>
  useGetPrd(requestId, {
    query: { refetchInterval: ({ state }) => (state.data?.writingSince ? WRITING_MS : REFRESH_MS) },
  });
