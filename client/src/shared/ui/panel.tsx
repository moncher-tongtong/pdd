import type { ReactNode } from 'react';

/** 패널의 머리예요. kicker에 무엇인지와 어디에 든 것인지를 적고, 그 아래에 이름을 크게 적어요. */
export function Head({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <header className="panel-head">
      <p className="panel-kicker">{kicker}</p>
      <h2>{children}</h2>
    </header>
  );
}

export function Section({
  title,
  count,
  action,
  children,
}: {
  title: string;
  count?: number;
  /** 제목 줄 끝에 놓는 버튼이에요. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel-section">
      <h3>
        {title}
        {count !== undefined && <span>{count}</span>}
        {action}
      </h3>
      {children}
    </section>
  );
}

/** 적을 것이 없으면 제목도 보이지 않아요. */
export function ListSection({ title, items }: { title: string; items: ReactNode[] }) {
  if (!items.length) return null;
  return (
    <Section title={title} count={items.length}>
      <ul>{items}</ul>
    </Section>
  );
}
