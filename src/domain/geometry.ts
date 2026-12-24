export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

export interface Match {
  readonly from: Point;
  readonly to: Point;
}

/** Row-major 3×3 projective transform with its last term fixed at 1. */
export type Homography = readonly [number, number, number, number, number, number, number, number];

export const project = (h: Homography, { x, y }: Point): Point => {
  const w = h[6] * x + h[7] * y + 1;
  return { x: (h[0] * x + h[1] * y + h[2]) / w, y: (h[3] * x + h[4] * y + h[5]) / w };
};

export const inset = (box: Box, by: number): Box => ({
  x: box.x + by,
  y: box.y + by,
  width: Math.max(0, box.width - 2 * by),
  height: Math.max(0, box.height - 2 * by),
});

export const cornersOf = ({ x, y, width, height }: Box): readonly [Point, Point, Point, Point] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

/** Least-squares fit over four or more matches; null when they do not pin a plane down. */
export const fitHomography = (matches: readonly Match[]): Homography | null => {
  if (matches.length < 4) return null;
  // Normal equations AᵀA h = Aᵀb, one 8-unknown row pair per match.
  const system = Array.from({ length: 8 }, () => new Float64Array(9));
  const add = (row: readonly number[], value: number): void => {
    system.forEach((line, i) => {
      const left = row[i] ?? 0;
      row.forEach((right, j) => (line[j] = (line[j] ?? 0) + left * right));
      line[8] = (line[8] ?? 0) + left * value;
    });
  };
  // Scaling both sides near 1 keeps the squared system well conditioned.
  const scaleFrom = largest(matches.map((match) => match.from));
  const scaleTo = largest(matches.map((match) => match.to));
  for (const { from, to } of matches) {
    const [x, y, u, v] = [from.x / scaleFrom, from.y / scaleFrom, to.x / scaleTo, to.y / scaleTo];
    add([x, y, 1, 0, 0, 0, -u * x, -u * y], u);
    add([0, 0, 0, x, y, 1, -v * x, -v * y], v);
  }
  const h = solve(system);
  if (h === null) return null;
  const [a, b, c, d, e, f, g, i] = h as unknown as Homography;
  const k = scaleTo / scaleFrom;
  return [a * k, b * k, c * scaleTo, d * k, e * k, f * scaleTo, g / scaleFrom, i / scaleFrom];
};

/** Mean distance, in target units, between where the matches land and where they should. */
export const reprojectionError = (h: Homography, matches: readonly Match[]): number =>
  matches.reduce((sum, { from, to }) => {
    const landed = project(h, from);
    return sum + Math.hypot(landed.x - to.x, landed.y - to.y);
  }, 0) / matches.length;

const largest = (points: readonly Point[]): number =>
  Math.max(1e-9, ...points.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));

/** Gauss–Jordan elimination with partial pivoting on an n×(n+1) system. */
const solve = (system: Float64Array[]): number[] | null => {
  const at = (row: number, column: number): number => system[row]?.[column] ?? 0;
  const n = system.length;
  for (let column = 0; column < n; column++) {
    let pivot = column;
    for (let row = column + 1; row < n; row++) {
      if (Math.abs(at(row, column)) > Math.abs(at(pivot, column))) pivot = row;
    }
    const pivotLine = system[pivot];
    const currentLine = system[column];
    if (!pivotLine || !currentLine || Math.abs(at(pivot, column)) < 1e-10) return null;
    system[pivot] = currentLine;
    system[column] = pivotLine;
    for (let row = 0; row < n; row++) {
      const line = system[row];
      if (row === column || !line) continue;
      const factor = at(row, column) / at(column, column);
      for (let j = column; j <= n; j++) line[j] = (line[j] ?? 0) - factor * at(column, j);
    }
  }
  return system.map((_, row) => at(row, n) / at(row, row));
};
