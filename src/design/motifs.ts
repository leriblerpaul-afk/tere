/**
 * Motifs façon tīfaifai : une silhouette végétale ou marine découpée dans un tissu plié en huit.
 * Chaque motif est décrit sur un seul pli, puis répété par rotation et miroir.
 * Module pur (aucune dépendance) : sert à l'app, à la planche de style et aux icônes.
 * Repère : carré de -100 à 100, centre en 0,0, « vers l'extérieur » = y positif avant rotation.
 */

export type MotifId =
  | 'tiare'
  | 'uru'
  | 'fougere'
  | 'apetahi'
  | 'vanille'
  | 'hibiscus'
  | 'nacre'
  | 'raie'
  | 'poisson'
  | 'corail'
  | 'ape'
  | 'baleine'
  | 'fara';

type P = [number, number];

const f = (n: number) => String(Math.round(n * 10) / 10);

function rotate([x, y]: P, deg: number): P {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
}

function signedArea(pts: P[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a;
}

/** Contour fermé ; toujours dans le même sens pour que les superpositions s'additionnent. */
function toPath(points: P[], smooth: boolean): string {
  const pts = signedArea(points) < 0 ? [...points].reverse() : points;
  const n = pts.length;
  if (!smooth) return `M${pts.map((p) => `${f(p[0])} ${f(-p[1])}`).join('L')}Z`;
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  let d = `M${f(start[0])} ${f(-start[1])}`;
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    d += `Q${f(pts[i][0])} ${f(-pts[i][1])} ${f(m[0])} ${f(-m[1])}`;
  }
  return d + 'Z';
}

interface Piece {
  pts: P[];
  smooth: boolean;
}

/** Forme symétrique autour de son axe, donnée par sa moitié droite de bas en haut. */
const sym = (half: P[], smooth = true): Piece => ({ pts: [...half, ...[...half].reverse().map(([x, y]) => [-x, y] as P)], smooth });

/** Place une pièce : pivote sur elle-même de `tilt`, puis décale vers l'extérieur. */
const place = (p: Piece, r: number, tilt = 0, x = 0): Piece => ({
  ...p,
  pts: p.pts.map((q) => {
    const [a, b] = rotate(q, tilt);
    return [a + x, b + r] as P;
  }),
});

const petal = (len: number, width: number, belly = 0.6): Piece =>
  sym([
    [width * 0.12, 0],
    [width * 0.42, len * belly * 0.45],
    [width * 0.55, len * belly],
    [width * 0.42, len * (belly + (1 - belly) * 0.62)],
    [width * 0.06, len * 1.04],
  ]);

const disc = (r: number, y: number, x = 0): Piece => ({
  pts: Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return [x + 1.08 * r * Math.cos(a), y + 1.08 * r * Math.sin(a)] as P;
  }),
  smooth: true,
});

/** Feuille profondément lobée de l'arbre à pain. */
function uruLeaf(len: number, width: number, lobes = 4): Piece {
  const half: P[] = [[1.4, 0], [1.6, len * 0.1]];
  for (let i = 0; i < lobes; i++) {
    const t = 0.13 + (i / lobes) * 0.72;
    const env = Math.sin(Math.PI * (0.24 + 0.62 * (i / (lobes - 1 || 1)))) * width * 0.5;
    const step = (0.72 / lobes) * len;
    half.push([env * 0.55, t * len + step * 0.12], [env * 1.08, t * len + step * 0.62], [env * 0.98, t * len + step * 1.18], [env * 0.4, t * len + step * 1.0]);
  }
  half.push([width * 0.1, len * 0.9], [width * 0.07, len * 0.98], [0.4, len * 1.05]);
  return sym(half);
}

/** Fronde de fougère : une tige et des folioles pointues. */
function fern(len: number, width: number, leaflets = 8): Piece {
  const half: P[] = [[1.5, 0]];
  for (let i = 0; i < leaflets; i++) {
    const t = i / leaflets;
    const w = width * 0.5 * Math.sin(Math.PI * Math.min(1, 0.3 + 0.7 * t) * 0.97) + 1.6;
    const y = len * (0.1 + 0.85 * t);
    const h = (len * 0.85) / leaflets;
    half.push([1.5, y], [w * 0.55, y + h * 0.2], [w, y + h * 0.95], [w * 0.5, y + h * 0.82], [1.4, y + h * 0.72]);
  }
  half.push([0.8, len * 0.97], [0.2, len * 1.04]);
  return sym(half, false);
}

/** Branche de corail : un tronc et des doigts arrondis. */
function coral(len: number): Piece[] {
  const finger = (l: number, w: number) => sym([[w * 0.5, -2], [w * 0.46, l * 0.5], [w * 0.62, l * 0.86], [w * 0.5, l * 1.05], [w * 0.2, l * 1.1]]);
  return [
    finger(len, 8),
    place(finger(len * 0.5, 7), len * 0.26, 42),
    place(finger(len * 0.5, 7), len * 0.26, -42),
    place(finger(len * 0.34, 6.4), len * 0.6, 38),
    place(finger(len * 0.34, 6.4), len * 0.6, -38),
    place(finger(len * 0.22, 5.4), len * 0.47, 6, len * 0.24),
    place(finger(len * 0.22, 5.4), len * 0.47, -6, -len * 0.24),
  ];
}

const heartLeaf = (len: number, width: number): Piece =>
  sym([
    [1, len * 0.16],
    [width * 0.22, -len * 0.05],
    [width * 0.5, len * 0.04],
    [width * 0.58, len * 0.34],
    [width * 0.36, len * 0.68],
    [width * 0.08, len * 0.94],
    [0.3, len * 1.06],
  ]);

const fluke = (w: number, h: number): Piece =>
  sym([
    [2.6, 0],
    [3.4, h * 0.36],
    [w * 0.2, h * 0.62],
    [w * 0.44, h * 0.74],
    [w * 0.56, h * 1.06],
    [w * 0.34, h * 1.02],
    [w * 0.14, h * 0.94],
    [0.6, h * 0.8],
  ]);

const manta = (w: number, h: number): Piece =>
  sym([
    [0.7, -h * 0.62],
    [1.2, -h * 0.1],
    [w * 0.16, h * 0.1],
    [w * 0.4, h * 0.2],
    [w * 0.6, h * 0.46],
    [w * 0.34, h * 0.62],
    [w * 0.16, h * 0.76],
    [w * 0.15, h * 1.02],
    [w * 0.08, h * 0.98],
    [w * 0.06, h * 0.82],
    [0.5, h * 0.8],
  ]);

const fish = (len: number, w: number): Piece =>
  sym([
    [w * 0.5, -len * 0.06],
    [w * 0.46, len * 0.06],
    [w * 0.1, len * 0.22],
    [w * 0.34, len * 0.38],
    [w * 0.58, len * 0.62],
    [w * 0.38, len * 0.86],
    [w * 0.06, len * 1.05],
  ]);

const shell = (len: number, w: number): Piece =>
  sym([
    [w * 0.24, 0],
    [w * 0.26, len * 0.1],
    [w * 0.14, len * 0.16],
    [w * 0.5, len * 0.36],
    [w * 0.6, len * 0.7],
    [w * 0.36, len * 1.0],
    [w * 0.1, len * 1.06],
  ]);

/** Pièces d'un motif : `axe` sur les 4 axes, `diag` sur les 4 diagonales, `libre` en miroir partout. */
interface Recipe {
  axe?: Piece[];
  diag?: Piece[];
  /** [pièce, angle] : répétée aux 8 positions en miroir. */
  libre?: [Piece, number][];
  /** Découpes (couleur du fond), mêmes règles. */
  coupeAxe?: Piece[];
  coupeDiag?: Piece[];
}

const RECIPES: Record<MotifId, () => Recipe> = {
  tiare: () => ({
    axe: [petal(60, 25, 0.66), place(heartLeaf(28, 20), 66)],
    diag: [petal(60, 25, 0.66), place(uruLeaf(46, 30, 3), 66)],
    coupeAxe: [disc(3, 0), place(petal(30, 2.6, 0.5), 18)],
    coupeDiag: [disc(3, 0), place(petal(30, 2.6, 0.5), 18), disc(2.2, 9)],
  }),
  uru: () => ({
    axe: [place(uruLeaf(82, 58, 4), 12)],
    diag: [place(uruLeaf(94, 40, 4), 20), disc(10, 14)],
    libre: [[place(petal(20, 8), 76), 22.5]],
    coupeAxe: [place(petal(62, 2.6, 0.4), 18)],
    coupeDiag: [place(petal(66, 2.4, 0.4), 32), disc(3.4, 14)],
  }),
  fougere: () => ({
    axe: [place(fern(84, 40, 9), 10)],
    diag: [place(fern(106, 42, 10), 10)],
    libre: [[place(petal(20, 7), 72), 22.5]],
    coupeAxe: [disc(4, 0)],
  }),
  apetahi: () => ({
    // Demi-fleur de la tiare ʻapetahi, endémique du mont Temehani à Raʻiatea.
    axe: [
      ...[-64, -32, 0, 32, 64].map((a) => place(petal(38, 15, 0.7), 44, a)),
      sym([[3, 4], [2, 30], [7, 46], [3, 50]]),
    ],
    diag: [place(uruLeaf(60, 26, 3), 26), place(petal(24, 9), 90)],
    coupeAxe: [disc(3.2, 47)],
    coupeDiag: [disc(4, 0)],
  }),
  vanille: () => ({
    axe: [petal(38, 21, 0.6), place(petal(30, 7, 0.5), 60, 0)],
    diag: [petal(28, 14, 0.6), place(heartLeaf(48, 28), 62)],
    libre: [
      [{ pts: [[0, 24], [5, 34], [9, 52], [8, 74], [2, 92], [-2, 93], [2, 74], [3, 52], [0, 36], [-3, 26]], smooth: true }, 14],
      [{ pts: [[0, 28], [5, 40], [7, 56], [5, 72], [1, 80], [-2, 80], [0, 66], [1, 54], [-1, 42], [-3, 31]], smooth: true }, 27],
    ],
    coupeAxe: [disc(4.4, 0), place(petal(18, 2.4), 14)],
    coupeDiag: [place(petal(34, 2.2, 0.4), 66)],
  }),
  hibiscus: () => ({
    axe: [
      sym([[4, 0], [17, 16], [29, 34], [27, 48], [19, 53], [14, 60], [5, 57], [0.6, 61]]),
      place(petal(26, 9, 0.5), 66),
    ],
    diag: [sym([[2.2, 10], [1.7, 56], [2, 66]]), disc(4.6, 70), disc(3.2, 62, 6), disc(3.2, 62, -6), place(uruLeaf(42, 30, 3), 78)],
    coupeAxe: [place(petal(32, 3.2, 0.5), 14), place(petal(22, 2.4, 0.5), 18, 26, 6), place(petal(22, 2.4, 0.5), 18, -26, -6)],
    coupeDiag: [sym([[4.4, 13], [3.4, 40], [1.4, 46]])],
  }),
  nacre: () => ({
    axe: [place(shell(58, 56), 34)],
    diag: [place(shell(46, 40), 58), petal(46, 13, 0.6)],
    coupeAxe: [disc(5, 70), ...[-30, -10, 10, 30].map((a) => place(petal(24, 2.4, 0.5), 46, a, a * 0.12))],
    coupeDiag: [disc(3.6, 88)],
  }),
  raie: () => ({
    axe: [place(manta(74, 46), 46)],
    diag: [place(manta(54, 36), 82), petal(44, 12, 0.6)],
    coupeAxe: [disc(4, 0), place(petal(18, 3), 58, 24, 5), place(petal(18, 3), 58, -24, -5)],
  }),
  poisson: () => ({
    axe: [place(fish(62, 38), 26)],
    diag: [place(fish(56, 32), 60), petal(48, 12, 0.6)],
    libre: [[place(petal(16, 6), 84), 24]],
    coupeAxe: [disc(2.6, 76, 6), disc(2.6, 76, -6), place(petal(24, 3, 0.5), 44)],
    coupeDiag: [place(petal(22, 2.6, 0.5), 76)],
  }),
  corail: () => ({
    axe: coral(80).map((p) => place(p, 10)),
    diag: [...coral(66).map((p) => place(p, 44)), petal(46, 9, 0.6)],
    libre: [[disc(3.4, 40), 22.5]],
    coupeAxe: [disc(4, 0)],
  }),
  ape: () => ({
    axe: [place(heartLeaf(66, 54), 30), sym([[2, 0], [1.6, 40]], false)],
    diag: [place(heartLeaf(58, 38), 56), sym([[1.8, 0], [1.5, 64]], false), disc(6, 0)],
    coupeAxe: [place(petal(42, 2.8, 0.4), 40), place(petal(20, 2.2), 48, 44, 4), place(petal(20, 2.2), 48, -44, -4)],
    coupeDiag: [place(petal(36, 2.4, 0.4), 66)],
  }),
  baleine: () => ({
    axe: [place(fluke(74, 58), 34), petal(30, 15, 0.6)],
    diag: [place(fluke(46, 40), 76), petal(66, 12, 0.6)],
    coupeAxe: [disc(4, 0)],
    libre: [[place(petal(13, 6), 58), 24]],
  }),
  fara: () => ({
    axe: [0, 24, -24].map((a) => place(petal(82, 13, 0.45), 8, a)),
    diag: [place(petal(104, 15, 0.5), 14), disc(9, 12)],
    coupeAxe: [place(petal(52, 2.4, 0.4), 20), disc(4, 0)],
    coupeDiag: [place(petal(66, 2.6, 0.4), 32)],
  }),
};

export interface MotifPaths {
  /** Silhouette (à remplir avec la couleur du motif). */
  forme: string;
  /** Découpes intérieures (à remplir avec la couleur du fond). */
  coupes: string;
}

const cache = new Map<MotifId, MotifPaths>();

function spread(pieces: Piece[] | undefined, offset: number): string {
  let d = '';
  for (const p of pieces ?? []) for (let k = 0; k < 4; k++) d += toPath(p.pts.map((q) => rotate(q, offset + k * 90)), p.smooth);
  return d;
}

export function motifPaths(id: MotifId): MotifPaths {
  const hit = cache.get(id);
  if (hit) return hit;
  const r = RECIPES[id]();
  let forme = spread(r.axe, 0) + spread(r.diag, 45);
  for (const [piece, angle] of r.libre ?? []) {
    const mirrored: Piece = { ...piece, pts: piece.pts.map(([x, y]) => [-x, y] as P) };
    forme += spread([piece], angle) + spread([mirrored], -angle);
  }
  const out = { forme, coupes: spread(r.coupeAxe, 0) + spread(r.coupeDiag, 45) };
  cache.set(id, out);
  return out;
}

export const MOTIF_IDS = Object.keys(RECIPES) as MotifId[];
