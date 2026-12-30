'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { LanguagePicker, LanguageProvider, useWords } from './language';
import type { Words } from './words/en';

interface Props {
  readonly says: (words: Words) => { readonly heading: string; readonly lead: string };
  /** Offered when trying again can help. */
  readonly onRetry?: () => void;
}

/** Where the app cannot go on. It says so in the app's own words, and offers a way out. */
export const DeadEnd = (props: Props) => (
  <LanguageProvider title={(words) => props.says(words).heading}>
    <main>
      <Message {...props} />
    </main>
  </LanguageProvider>
);

const Message = ({ says, onRetry }: Props) => {
  const words = useWords();
  const { heading, lead } = says(words);
  const title = useRef<HTMLHeadingElement>(null);
  const replaced = onRetry !== undefined;
  useEffect(() => {
    // What the person was using is gone: tell them, and take the keyboard along.
    if (replaced) title.current?.focus();
  }, [replaced]);
  return (
    <>
      <div className="masthead">
        <p className="brand">Inkmerge</p>
        <LanguagePicker />
      </div>
      <div className="dead-end">
        <h1 ref={title} tabIndex={-1}>
          {heading}
        </h1>
        <p>{lead}</p>
        {onRetry ? (
          <button type="button" className="primary" onClick={onRetry}>
            {words.failed.again}
          </button>
        ) : (
          <Link href="/" className="button primary">
            {words.lost.home}
          </Link>
        )}
      </div>
    </>
  );
};
