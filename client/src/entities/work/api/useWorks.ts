import { useGetWorks } from '@/shared/api/generated/work/work';

const REFRESH_MS = 2000;

/** 어느 화면을 보고 있든 돌고 있는 일을 알 수 있게 계속 다시 받아요. */
export const useWorks = () => useGetWorks({ query: { refetchInterval: REFRESH_MS } });
