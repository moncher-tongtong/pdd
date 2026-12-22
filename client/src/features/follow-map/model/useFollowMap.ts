import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getGetMapQueryKey } from '@/shared/api/generated/product-map/product-map';

/**
 * 서버가 새로 받았다고 알리면 맵을 다시 받게 해요.
 *
 * 끊겼다 다시 이어졌을 때도 다시 받아요. 서버는 받은 것을 메모리에만 둬서 그 사이에 맵이 달라졌을 수 있어요.
 */
export function useFollowMap(): void {
  const client = useQueryClient();
  useEffect(() => {
    const events = new EventSource('api/events');
    const refresh = (): void => void client.invalidateQueries({ queryKey: getGetMapQueryKey() });
    events.onmessage = refresh;
    events.onopen = refresh;
    return () => events.close();
  }, [client]);
}
