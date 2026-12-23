import { useGetBuild } from '@/shared/api/generated/request-build/request-build';

const REFRESH_MS = 3000;

/** 다른 사람이 확정하면 저절로 시작해서, 화면을 보고 있는 동안 계속 다시 받아요. */
export const useBuild = (requestId: string) =>
  useGetBuild(requestId, { query: { refetchInterval: REFRESH_MS } });
