'use client';
import { type PointerEvent, useCallback, useEffect, useRef } from 'react';
import type { Photo } from '@/application/ports';
import { layoutSheet } from '@/domain/layout';
import type { Sheet } from '@/domain/sheet';
import { CANVAS_SCALE, contextOf, drawSheet, photoFromCanvas } from '@/infrastructure/browser-photo';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';

const INK = '#1f3fa8';

/** What our example volunteer wrote. Keys of cells that are not on the page are ignored. */
const EXAMPLE: Readonly<Record<string, string>> = {
  'r1/delivered': '✓',
  'r2/missed': '✓',
  'r3/delivered': '✓',
  'r3/note': 'Knock on the window',
  'r5/delivered': '✓',
};

interface Props {
  readonly sheet: Sheet;
  readonly busy: boolean;
  readonly onRead: (photo: Photo) => void;
}

/** The page on screen, for people without a printer. What is drawn here goes through the same reader as a photo. */
export const WritingDesk = ({ sheet, busy, onRead }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  const reset = useCallback(async () => {
    if (canvasRef.current) await drawSheet(canvasRef.current, renderSheetSvg(sheet));
  }, [sheet]);
  useEffect(() => void reset(), [reset]);

  const at = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = event.currentTarget.width / box.width;
    return { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale };
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!last.current) return;
    const point = at(event);
    const context = contextOf(event.currentTarget);
    context.strokeStyle = INK;
    context.lineWidth = 0.6 * CANVAS_SCALE;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(last.current.x, last.current.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    last.current = point;
  };

  const read = () => {
    if (canvasRef.current) onRead(photoFromCanvas(canvasRef.current));
  };

  const hasExample = sheet.table.rows.some((row) =>
    sheet.table.columns.some((column) => EXAMPLE[`${row.id}/${column.key}`]),
  );

  const fillIn = async () => {
    await reset();
    if (!canvasRef.current) return;
    writeExample(contextOf(canvasRef.current), sheet);
    read();
  };

  return (
    <div className="desk">
      <div className="actions">
        {hasExample && (
          <button type="button" className="primary" disabled={busy} onClick={() => void fillIn()}>
            Fill in an example and read it
          </button>
        )}
        <button type="button" disabled={busy} onClick={read}>
          Read what I wrote
        </button>
        <button type="button" disabled={busy} onClick={() => void reset()}>
          Clear the pen
        </button>
      </div>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Page ${sheet.id}. Draw on it with a mouse, finger or stylus, or use the example button.`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = at(event);
        }}
        onPointerMove={draw}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
    </div>
  );
};

const writeExample = (context: CanvasRenderingContext2D, sheet: Sheet): void => {
  const mm = CANVAS_SCALE;
  context.strokeStyle = context.fillStyle = INK;
  context.lineWidth = 0.7 * mm;
  context.lineCap = context.lineJoin = 'round';
  for (const { rowId, column, penArea } of layoutSheet(sheet.table).cells) {
    const content = EXAMPLE[`${rowId}/${column.key}`];
    if (!content || !penArea) continue;
    const { x, y, height } = penArea;
    if (column.kind === 'check') {
      context.beginPath();
      context.moveTo((x + 2) * mm, (y + 5) * mm);
      context.lineTo((x + 4) * mm, (y + 7) * mm);
      context.lineTo((x + 8) * mm, (y + 1.5) * mm);
      context.stroke();
    } else {
      context.font = `${5.5 * mm}px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`;
      context.fillText(content, (x + 3) * mm, (y + height - 4.5) * mm);
    }
  }
};
