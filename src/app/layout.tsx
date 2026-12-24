import type { Metadata } from 'next';
import { Atkinson_Hyperlegible_Next } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const atkinson = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--font' });

export const metadata: Metadata = {
  title: 'Inkmerge: your clipboard is a branch',
  description:
    'Print live records, write on them with a pen, photograph the page, and merge the ink back without losing what changed meanwhile.',
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" className={atkinson.variable}>
      <body>{children}</body>
    </html>
  );
}
