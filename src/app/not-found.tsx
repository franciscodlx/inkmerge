'use client';
import { DeadEnd } from '@/ui/dead-end';

export default function NotFound() {
  return <DeadEnd says={({ lost }) => lost} />;
}
