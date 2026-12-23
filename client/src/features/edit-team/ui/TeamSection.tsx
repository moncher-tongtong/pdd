import type { ReactNode } from 'react';

export function TeamSection({
  title,
  hint,
  error,
  children,
}: {
  title: string;
  hint: string;
  error: Error | null;
  children: ReactNode;
}) {
  return (
    <section className="team-section" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <p className="fm-muted">{hint}</p>
      </header>
      {error && <p role="alert">{error.message}</p>}
      {children}
    </section>
  );
}
