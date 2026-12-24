import { Plies } from '@/ui/plies';
import { Workspace } from '@/ui/workspace';

export default function Home() {
  return (
    <main>
      <header className="hero">
        <div>
          <p className="brand">Inkmerge</p>
          <h1>Your clipboard is a branch.</h1>
          <p>
            Volunteers write on paper. The office keeps changing the records. Photograph the page when it
            comes back, and Inkmerge combines both without losing a change.
          </p>
        </div>
        <Plies
          plies={[
            { side: 'printed', label: 'The page said', children: 'Key under the blue pot' },
            { side: 'pen', label: 'The pen wrote', children: 'Knock on the window' },
            { side: 'record', label: 'The record says now', children: 'Key is with the neighbour' },
          ]}
        />
      </header>
      <Workspace />
    </main>
  );
}
