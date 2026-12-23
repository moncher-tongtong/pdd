import { useGetBuildSteps } from '@/shared/api/generated/request-build/request-build';

const REFRESH_MS = 1500;

/** 과정을 열어 둔 동안 에이전트가 한 일을 계속 다시 받아요. */
export const useBuildSteps = (requestId: string) =>
  useGetBuildSteps(requestId, { query: { refetchInterval: REFRESH_MS } });
