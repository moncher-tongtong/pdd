import { useSyncExternalStore } from 'react';

/** 화면마다의 주소예요. 서버가 파일만 내놓아도 되게 해시에 적어요. */
export const ROUTES = {
  features: '#/',
  map: '#/map',
  requests: '#/requests',
  settings: '#/settings',
  chat: (request: string): string => `#/requests/${encodeURIComponent(request)}`,
  product: (id: string): string => `#/products/${encodeURIComponent(id)}`,
};

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** 대화를 보는 주소면 어느 요청인지 돌려줘요. */
export function chatIn(route: string): string | undefined {
  const [, request] = /^#\/requests\/(.+)$/.exec(route) ?? [];
  return request && decodeURIComponent(request);
}

export const useRoute = (): string => useSyncExternalStore(subscribe, () => window.location.hash);
