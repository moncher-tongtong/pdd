import { useGetDirectWorks } from '@/shared/api/generated/request-intake/request-intake';

const REFRESH_MS = 3000;

/** 다른 사람이 언제 참여하거나 확정할지 몰라서 화면을 보고 있는 동안 계속 다시 받아요. */
export const useDirectWorks = () => useGetDirectWorks({ query: { refetchInterval: REFRESH_MS } });
