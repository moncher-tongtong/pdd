import type { ReactNode } from 'react';

/** 패널에서 정의를 적는 조각이에요. */
export function Head({ children }: { children: ReactNode }) {
  return <div className="fm-panel-head">{children}</div>;
}

export function Row({ title, text }: { title: string; text: string }) {
  return (
    <div className="fm-row">
      <span className="fm-muted">{title}</span>
      <span>{text}</span>
    </div>
  );
}

/** 적을 것이 없으면 제목도 보이지 않아요. */
export function Section({ title, items }: { title: string; items: ReactNode[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul>{items}</ul>
    </section>
  );
}
