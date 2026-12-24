import type { Table } from './sheet';

/** The demo everybody can try: one volunteer's round for a home-delivered meals kitchen. All people are invented. */
export const mealRoute: Table = {
  title: 'Tuesday lunch round, North side',
  columns: [
    { key: 'person', title: 'Person and address', kind: 'context', widthMm: 54 },
    { key: 'meal', title: 'Meal', kind: 'context', widthMm: 32 },
    { key: 'delivered', title: 'Delivered', kind: 'check', widthMm: 21.5 },
    { key: 'missed', title: 'No answer', kind: 'check', widthMm: 21.5 },
    { key: 'note', title: 'Note for the next visit', kind: 'text', widthMm: 62 },
  ],
  rows: [
    person('r1', 'Ruth Abbott\n14 Mill Lane', 'Regular', 'Ring twice'),
    person('r2', 'Samuel Ortiz\n22 Mill Lane, flat 3', 'Diabetic', ''),
    person('r3', 'Ines Carvalho\n5 Orchard Road', 'Soft food', 'Key under the blue pot'),
    person('r4', 'Walter Nkemelu\n61 Orchard Road', 'Regular', ''),
    person('r5', 'Joan Petrie\n8 Station Street', 'No nuts', 'Dog is friendly'),
    person('r6', 'Tomasz Wilk\n19 Station Street', 'Regular', ''),
    person('r7', 'Amina Yusuf\n30 Bridge Street', 'Halal', 'Use the side door'),
    person('r8', 'Dorothy Lam\n44 Bridge Street', 'Low salt', ''),
  ],
};

function person(id: string, who: string, meal: string, note: string): Table['rows'][number] {
  return { id, cells: { person: who, meal, delivered: false, missed: false, note } };
}
