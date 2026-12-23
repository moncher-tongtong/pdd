import type { ReactNode } from 'react';
import { Spinner } from '@/shared/ui/Spinner';

export function TeamSection({
  title,
  hint,
  saving,
  error,
  children,
}: {
  title: string;
  hint: string;
  saving: boolean;
  error: Error | null;
  children: ReactNode;
}) {
  return (
    <section className="team-section" aria-label={title}>
      <header>
        <h2>
          {title} {saving && <Spinner />}
        </h2>
        <p className="fm-muted">{hint}</p>
      </header>
      {error && <p role="alert">{error.message}</p>}
      {children}
    </section>
  );
}
