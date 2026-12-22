import { useSyncExternalStore } from 'react';

/** 화면마다의 주소예요. 서버가 파일만 내놓아도 되게 해시에 적어요. */
export const ROUTES = {
  features: '#/',
  map: '#/map',
  requests: '#/requests',
  product: (id: string): string => `#/products/${encodeURIComponent(id)}`,
};

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export const useRoute = (): string => useSyncExternalStore(subscribe, () => window.location.hash);
