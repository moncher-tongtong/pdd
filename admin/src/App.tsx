import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { useAddress } from './address';
import { getGetOperatorQueryKey, useGetOperator } from './api/admin';
import { Console } from './Console';
import { Refusal } from './http';
import { Refused, SignedOut } from './SignIn';

/** 받지 못했을 때 되풀이하지 않고 바로 알려요. 창으로 돌아오거나 화면을 옮기면 다시 받아요. */
function newClient(): QueryClient {
  const operator = getGetOperatorQueryKey();
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, networkMode: 'always' },
      // 인터넷이 끊겼을 때 누른 것을 이어진 뒤에 몰래 보내지 않고, 보내지 못했다고 바로 알려요.
      mutations: { networkMode: 'always' },
    },
    // 로그인이 끝나서 받지 못한 것이면 로그인 화면으로 돌아가요.
    queryCache: new QueryCache({
      onError: (_error, { queryKey }) => {
        if (queryKey[0] !== operator[0]) void client.invalidateQueries({ queryKey: operator });
      },
    }),
    // 하나를 바꾸면 조직과 사람, 기능, 기록이 함께 바뀌어요. 거절당했으면 그사이에 다른 운영자가 바꿨을 수 있어요.
    mutationCache: new MutationCache({ onSettled: () => client.invalidateQueries() }),
  });
  return client;
}

export function App() {
  const [client] = useState(newClient);
  const address = useAddress();
  // 서버가 운영자가 아닌 계정을 이 주소로 돌려보내요.
  if (address === '#/refused') return <Refused />;
  return (
    <QueryClientProvider client={client}>
      <Entrance />
    </QueryClientProvider>
  );
}

function Entrance() {
  const { data: operator, error } = useGetOperator();
  if (error instanceof Refusal && error.status === 401) return <SignedOut />;
  if (operator) return <Console operator={operator} />;
  return (
    error && (
      <main>
        <p role="alert">{error.message}</p>
      </main>
    )
  );
}
