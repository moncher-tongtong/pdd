import { useGetNotices } from '@/shared/api/generated/notice/notice';

const REFRESH_MS = 3000;

/** 다른 창을 보는 동안 알리는 것이라 화면이 가려져 있어도 계속 받아요. */
export const useNotices = () =>
  useGetNotices({ query: { refetchInterval: REFRESH_MS, refetchIntervalInBackground: true } });
