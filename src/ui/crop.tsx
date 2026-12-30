'use client';
import { useEffect, useRef } from 'react';
import type { GrayImage } from '@/domain/ink';
import { canvasFrom } from '@/infrastructure/browser-photo';

export const Crop = ({ image, label }: { readonly image: GrayImage; readonly label: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) canvasFrom(image, ref.current);
  }, [image]);
  return <canvas ref={ref} className="crop" role="img" aria-label={label} />;
};
