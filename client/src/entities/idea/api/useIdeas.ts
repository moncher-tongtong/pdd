import { useGetIdeas } from '@/shared/api/generated/idea/idea';

const REFRESH_MS = 3000;

/** 다른 사람이 언제 의견을 더할지 몰라서 화면을 보고 있는 동안 계속 다시 받아요. */
export const useIdeas = () => useGetIdeas({ query: { refetchInterval: REFRESH_MS } });
