'use client';
import { DeadEnd } from '@/ui/dead-end';

export default function Failed({ retry }: { readonly retry: () => void }) {
  return <DeadEnd says={({ failed }) => failed} onRetry={retry} />;
}
