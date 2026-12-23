import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useMap, useRemote } from '@/entities/map';
import { useFollowMap } from '@/features/follow-map';
import { useNotify } from '@/features/notify';
import { SignIn } from '@/features/sign-in';
import { useGetSession } from '@/shared/api/generated/account/account';
import { UI } from '@/shared/config/ui';
import { Loading } from '@/shared/ui/Loading';
import { Shell } from './Shell';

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
      <Entrance />
    </QueryClientProvider>
  );
}

/** 로그인해야 하는 서버면 먼저 로그인하게 해요. 서버에 닿지 못한 것은 맵이 알려요. */
function Entrance() {
  const { data: session, isPending } = useGetSession();
  if (isPending) return <Loading />;
  return session?.state === 'signed-out' ? <SignIn project={session.project} /> : <Served />;
}

/** 서버가 계산한 맵을 받아 보여 줘요. 서버가 새로 받았다고 알리면 다시 받아요. */
function Served() {
  const { data, isError } = useMap();
  const remote = useRemote();
  const lost = useFollowMap();
  useNotify();

  const title = data?.map?.title;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  if (data) return <Shell charted={data} remote={remote} lost={lost} />;
  return isError ? <Shell charted={{ problems: [UI.loadFailed] }} /> : <Loading />;
}
