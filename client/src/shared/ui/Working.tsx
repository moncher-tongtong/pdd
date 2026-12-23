import type { ReactNode } from 'react';
import { Elapsed } from './Elapsed';
import { Spinner } from './Spinner';

/** 끝나기를 기다리는 일이 지금 돌고 있다고 알려요. `since`를 주면 시작한 뒤로 흐른 시간도 보여 줘요. */
export function Working({ since, children }: { since?: number; children: ReactNode }) {
  return (
    <p role="status" className="fm-muted working">
      <Spinner />
      <span>{children}</span>
      {since !== undefined && <Elapsed since={since} />}
    </p>
  );
}
