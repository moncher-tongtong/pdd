import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';

/** 서버가 요청이 바뀌었다고 알리거나 끊겼다 다시 이어지면 요청을 다시 받게 해요. */
export function useFollowRequests(): void {
  const client = useQueryClient();
  useEffect(() => {
    const events = new EventSource('api/requests/events');
    const refresh = (): void => void client.invalidateQueries({ queryKey: getGetRequestsQueryKey() });
    events.onmessage = refresh;
    events.onopen = refresh;
    return () => events.close();
  }, [client]);
}
