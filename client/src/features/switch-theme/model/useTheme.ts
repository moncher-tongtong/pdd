import { useLayoutEffect, useState, useSyncExternalStore } from 'react';

const systemDark = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)');

function subscribe(onChange: () => void): () => void {
  const query = systemDark();
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** 고르기 전에는 기기의 설정을 따르고 고른 뒤에는 고른 색을 써요. CSS는 `:root[data-viz]`를 봐요. */
export function useTheme(): [dark: boolean, toggle: () => void] {
  const system = useSyncExternalStore(subscribe, () => systemDark().matches);
  const [chosen, setChosen] = useState<boolean>();
  const dark = chosen ?? system;
  useLayoutEffect(() => {
    document.documentElement.dataset.viz = dark ? 'dark' : 'light';
  }, [dark]);
  return [dark, () => setChosen(!dark)];
}
