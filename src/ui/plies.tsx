import type { ReactNode } from 'react';

interface Ply {
  readonly side: 'printed' | 'pen' | 'record';
  readonly label: string;
  readonly children: ReactNode;
}

/** The three copies of a carbon form. One colour per side of the merge, everywhere in the app. */
export const Plies = ({ plies }: { readonly plies: readonly Ply[] }) => (
  <dl className="plies">
    {plies.map(({ side, label, children }) => (
      <div key={side} className={`ply ply-${side}`}>
        <dt>{label}</dt>
        <dd>{children}</dd>
      </div>
    ))}
  </dl>
);
