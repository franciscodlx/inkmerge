'use client';
import { useEffect, useRef } from 'react';
import type { GrayImage } from '@/domain/ink';
import { contextOf } from '@/infrastructure/browser-photo';

export const Crop = ({ image, label }: { readonly image: GrayImage; readonly label: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = image.width;
    canvas.height = image.height;
    const rgba = new Uint8ClampedArray(image.pixels.length * 4);
    image.pixels.forEach((value, i) => rgba.set([value, value, value, 255], i * 4));
    contextOf(canvas).putImageData(new ImageData(rgba, image.width, image.height), 0, 0);
  }, [image]);
  return <canvas ref={ref} className="crop" role="img" aria-label={label} />;
};
