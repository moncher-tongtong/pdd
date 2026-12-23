import { useGetTasks } from '@/shared/api/generated/task/task';

const REFRESH_MS = 3000;

/** 에이전트가 언제 올릴지 몰라서 화면을 보고 있는 동안 계속 다시 받아요. */
export const useTasks = () => useGetTasks({ query: { refetchInterval: REFRESH_MS } });
