import type { ReactNode } from 'react';

/** Centered section title with copper hairlines (design: .sec-t). */
export function SectionTitle({
  eyebrow,
  title,
  as: As = 'h2',
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  as?: 'h1' | 'h2';
}) {
  return (
    <div className="sec-t">
      <i className="hide-m" aria-hidden />
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <As className="h2">{title}</As>
      </div>
      <i className="hide-m" aria-hidden />
    </div>
  );
}
