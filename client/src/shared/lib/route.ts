import { useSyncExternalStore } from 'react';

/** 화면마다의 주소예요. 서버가 파일만 내놓아도 되게 해시에 적어요. */
export const ROUTES = {
  features: '#/',
  map: '#/map',
  ideas: '#/ideas',
  requests: '#/requests',
  settings: '#/settings',
  queue: '#/queue',
  idea: (id: string): string => `#/ideas/${encodeURIComponent(id)}`,
  /** `page` 옆에 그 요청의 대화를 열어요. */
  chat: (page: string, request: string): string => `${page}/${encodeURIComponent(request)}`,
  /** PRD 옆에 그 요청을 만드는 과정을 열어요. */
  build: (request: string): string => `#/requests/${encodeURIComponent(request)}/build`,
  product: (id: string): string => `#/products/${encodeURIComponent(id)}`,
};

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** 옆에 대화를 연 주소면 어느 화면의 어느 요청인지 돌려줘요. */
export function chatIn(address: string): { page: string; request: string } | undefined {
  const [, page, request] = /^(#\/(?:requests|queue))\/([^/]+)$/.exec(address) ?? [];
  return page ? { page, request: decodeURIComponent(request) } : undefined;
}

/** 옆에 만드는 과정을 연 주소면 어느 요청인지 돌려줘요. */
export function buildIn(address: string): string | undefined {
  const [, request] = /^#\/requests\/([^/]+)\/build$/.exec(address) ?? [];
  return request && decodeURIComponent(request);
}

/** 옆에 아이디어를 연 주소면 어느 것인지 돌려줘요. */
export function ideaIn(address: string): string | undefined {
  const [, id] = /^#\/ideas\/(.+)$/.exec(address) ?? [];
  return id && decodeURIComponent(id);
}

export const useRoute = (): string => useSyncExternalStore(subscribe, () => window.location.hash);
