import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { MapPage } from '@/pages/map';

/**
 * 맵은 서버가 바뀌었다고 알릴 때만 다시 받아요. 그래서 받은 것을 낡았다고 보지 않아요.
 *
 * 받지 못했을 때도 되풀이하지 않고 바로 알려요. 서버가 다시 뜨면 알림이 이어지면서 다시 받아요.
 */
const newClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, refetchOnWindowFocus: false, retry: false } },
  });

export function App() {
  const [client] = useState(newClient);
  return (
    <QueryClientProvider client={client}>
      <MapPage />
    </QueryClientProvider>
  );
}
