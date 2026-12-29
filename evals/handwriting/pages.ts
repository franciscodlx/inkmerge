import type { Sheet, Table } from '@/domain/sheet';

/** Invented notes of the kind volunteers leave, in both languages we expect. No real person is in them. */
const NOTES: readonly (readonly string[])[] = [
  [
    'Knock on the window',
    'Dog bites, stay outside',
    'New phone 555-0142',
    'Left with neighbour at no. 7',
    'Out of milk again',
    'Wants lunch before 11:30',
    'Bell broken, call first',
    'Asked for softer bread',
  ],
  [
    'Tocar en la ventana',
    'La llave está con la vecina',
    'No come pescado',
    'Timbre roto, llamar antes',
    'Pide menos sal',
    'Se mudó al 3.º piso',
    'Vuelve el jueves 14',
    'Perro suelto en el patio',
  ],
  [
    'Not home Mondays',
    'Side gate code 4471',
    'Allergic to eggs?',
    'Daughter visits Friday',
    'Speak up, hard of hearing',
    'Cancel until Jan 20',
    'Light bulb out on stairs',
    'Seemed unwell, told office',
  ],
];

const pageOf = (notes: readonly string[], index: number): Table => ({
  title: `Handwriting sample ${index + 1} of ${NOTES.length}`,
  columns: [
    { key: 'text', title: 'Copy this', kind: 'context', widthMm: 100 },
    { key: 'note', title: 'Write it here', kind: 'text', widthMm: 62 },
  ],
  rows: notes.map((text, row) => ({ id: `r${row + 1}`, cells: { text, note: '' } })),
});

/** Printed copies with fixed codes, so a photo of any of them can be read later. */
export const pages: readonly Sheet[] = NOTES.map((notes, index) => ({
  id: `EVA1PAGE0${index + 1}`,
  printedAt: '2026-12-29T00:00:00.000Z',
  table: pageOf(notes, index),
}));
