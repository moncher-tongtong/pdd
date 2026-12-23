import { useSyncExternalStore } from 'react';

const KEY = 'pdd-notify';

/** 다른 탭에서 바꾼 것은 브라우저가 storage로 알려 줘요. 이 탭에서 바꾼 것은 set이 알려요. */
function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function set(on: boolean): void {
  localStorage.setItem(KEY, on ? 'on' : 'off');
  window.dispatchEvent(new Event('storage'));
}

/** 켜 두었어도 브라우저에서 허용을 거두면 꺼진 것이에요. */
export const isOn = (): boolean =>
  localStorage.getItem(KEY) === 'on' && Notification.permission === 'granted';

export const useSwitch = (): [on: boolean, set: (on: boolean) => void] => [
  useSyncExternalStore(subscribe, isOn),
  set,
];
