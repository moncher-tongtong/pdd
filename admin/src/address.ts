import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** 지금 보고 있는 화면의 주소예요. 서버가 파일만 내놓아도 되게 해시에 적어요. */
export const useAddress = (): string => useSyncExternalStore(subscribe, () => window.location.hash);
