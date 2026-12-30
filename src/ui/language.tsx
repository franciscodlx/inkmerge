'use client';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { en, type Words } from './words/en';
import { es } from './words/es';

const WORDS = { en, es } as const;
export type Language = keyof typeof WORDS;

const CHOICE = 'inkmerge.language';
const CHANGED = 'inkmerge:language';

/** Something to say, kept as a way to say it, so that it changes language with everything else. */
export type Say = (words: Words) => string;
export const SILENCE: Say = () => '';

const subscribe = (notify: () => void): (() => void) => {
  window.addEventListener(CHANGED, notify);
  return () => window.removeEventListener(CHANGED, notify);
};

/** What the person chose, else the first language of their browser that we speak. */
const current = (): Language => {
  try {
    const chosen = localStorage.getItem(CHOICE);
    if (chosen === 'en' || chosen === 'es') return chosen;
  } catch {
    // Storage is off: the browser's language still works.
  }
  const spoken = navigator.languages.map((tag) => tag.slice(0, 2)).find((tag) => tag in WORDS);
  return spoken === 'es' ? 'es' : 'en';
};

const choose = (language: Language): void => {
  try {
    localStorage.setItem(CHOICE, language);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGED));
};

const LanguageContext = createContext<Language>('en');

interface ProviderProps {
  /** The name of the browser tab. */
  readonly title?: Say;
  readonly children: ReactNode;
}

export const LanguageProvider = ({ title = (words) => words.title, children }: ProviderProps) => {
  const language = useSyncExternalStore(subscribe, current, () => 'en' as const);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <LanguageContext value={language}>
      <title>{title(WORDS[language])}</title>
      {children}
    </LanguageContext>
  );
};

/** A message on screen. It is boxed because React would call a bare function instead of storing it. */
export const useSaying = (first: Say = SILENCE): readonly [string, (say: Say) => void] => {
  const words = useWords();
  const [{ say }, set] = useState({ say: first });
  return [say(words), useCallback((next: Say) => set({ say: next }), [])];
};

export const useLanguage = (): Language => useContext(LanguageContext);
export const useWords = (): Words => WORDS[useLanguage()];

const NAMES: readonly { readonly language: Language; readonly name: string }[] = [
  { language: 'en', name: 'English' },
  { language: 'es', name: 'Español' },
];

export const LanguagePicker = () => {
  const language = useLanguage();
  const words = useWords();
  return (
    <div className="languages" role="group" aria-label={words.language}>
      {NAMES.map(({ language: other, name }) => (
        <button
          key={other}
          type="button"
          lang={other}
          aria-pressed={other === language}
          onClick={() => choose(other)}
        >
          {name}
        </button>
      ))}
    </div>
  );
};
