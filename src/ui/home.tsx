'use client';
import { FrontDesk } from './front-desk';
import { LanguagePicker, LanguageProvider, useWords } from './language';
import { Plies } from './plies';

export const Home = () => (
  <LanguageProvider>
    <main>
      <Hero />
      <FrontDesk />
    </main>
  </LanguageProvider>
);

const Hero = () => {
  const { hero, sides } = useWords();
  return (
    <header>
      <div className="masthead">
        <p className="brand">Inkmerge</p>
        <LanguagePicker />
      </div>
      <div className="hero">
        <div>
          <h1>{hero.heading}</h1>
          <p>{hero.lead}</p>
        </div>
        <Plies
          plies={[
            { side: 'printed', label: sides.printed, children: hero.printed },
            { side: 'pen', label: sides.pen, children: hero.pen },
            { side: 'record', label: sides.record, children: hero.record },
          ]}
        />
      </div>
    </header>
  );
};
