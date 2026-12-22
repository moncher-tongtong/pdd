import { useGetMetrics } from '@/shared/api/generated/event-metric/event-metric';
import { useGetFlags } from '@/shared/api/generated/remote-flag/remote-flag';
import type { Remote } from '../model/types';

/** 코드에 있는 플래그의 원격 값과 이벤트의 지표를 따로 받아요. 원격을 읽어야 해서 맵과도 따로 받아요. */
export function useRemote(): Remote {
  return { flags: useGetFlags().data, metrics: useGetMetrics().data };
}
