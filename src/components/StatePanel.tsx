import type { ReactNode } from 'react';

export function StatePanel({
  title,
  children,
  tone = 'neutral',
}: {
  title: string;
  children: ReactNode;
  tone?: 'neutral' | 'error';
}) {
  return (
    <main className={`state-panel state-panel--${tone}`}>
      <div className="state-panel__card">
        <span className="brand-mark" aria-hidden="true">
          B
        </span>
        <h1>{title}</h1>
        <div>{children}</div>
      </div>
    </main>
  );
}
