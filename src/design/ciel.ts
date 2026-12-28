/** Ciel du bandeau selon l'heure de Tahiti : uniquement des aplats, comme des tissus superposés. */

export type Moment = 'nuit' | 'aube' | 'jour' | 'couchant';

export interface Ciel {
  moment: Moment;
  ciel: string;
  halo: string;
  astre: string;
  montagneLoin: string;
  montagne: string;
  lagon: string;
  recif: string;
  /** Texte posé sur le ciel et sur le lagon (contrastes testés). */
  texte: string;
  etoiles: boolean;
}

export const CIELS: Record<Moment, Omit<Ciel, 'moment'>> = {
  nuit: { ciel: '#0A1C33', halo: '#12294A', astre: '#F3E7C8', montagneLoin: '#16385A', montagne: '#06121F', lagon: '#0E3A52', recif: '#1C5A6E', texte: '#FBF6EC', etoiles: true },
  aube: { ciel: '#F7C9A8', halo: '#FADDBF', astre: '#D8343F', montagneLoin: '#C98F86', montagne: '#5C3A4A', lagon: '#2B7C86', recif: '#F2E3C4', texte: '#0E2F33', etoiles: false },
  jour: { ciel: '#9ADBD8', halo: '#B9E7E1', astre: '#F5A623', montagneLoin: '#5E9E7A', montagne: '#2F6B3C', lagon: '#006D77', recif: '#5CC8C2', texte: '#0E2F33', etoiles: false },
  couchant: { ciel: '#F08A4B', halo: '#F5A623', astre: '#FBE3A8', montagneLoin: '#A8433F', montagne: '#4A1F35', lagon: '#0A4A5C', recif: '#F5A623', texte: '#1C1420', etoiles: false },
};

/** `minutes` depuis minuit, heure locale de l'île ; lever et coucher en minutes aussi. */
export function momentDuJour(minutes: number, lever = 350, coucher = 1075): Moment {
  if (minutes < lever - 35 || minutes >= coucher + 35) return 'nuit';
  if (minutes < lever + 50) return 'aube';
  if (minutes >= coucher - 50) return 'couchant';
  return 'jour';
}

/** Position de l'astre (0 à 1 en x, 0 = horizon et 1 = zénith en y). */
export function positionAstre(minutes: number, lever = 350, coucher = 1075): { x: number; y: number } {
  const nuit = minutes < lever || minutes > coucher;
  const duree = nuit ? 1440 - (coucher - lever) : coucher - lever;
  const depuis = nuit ? (minutes > coucher ? minutes - coucher : minutes + 1440 - coucher) : minutes - lever;
  const t = Math.min(1, Math.max(0, depuis / duree));
  return { x: 0.08 + 0.84 * t, y: Math.sin(Math.PI * t) };
}

/** Silhouettes dans un repère de 360 × 200 ; l'horizon est à y = 150. */
export const MONTAGNES_LOIN = 'M190 150L214 132.4L226 134.8L246 113.2L256 118.8L268 102L279 115.6L291 110.8L312 130.8L330 134.8L352 145.2L360 146.8V150Z';
export const MONTAGNES = 'M-4 150V142.6L18 133.9L30 135.7L52 116.5L60 119.6L70 97.9L77 93L83 102.9L92 106.6L101 101L117 119.6L128 117.8L146 132.6L166 136.4L188 145.7L204 150Z';
export const ETOILES: [number, number, number][] = [
  [28, 26, 2.4], [64, 44, 1.6], [96, 18, 1.8], [128, 52, 2.2], [160, 24, 1.5], [196, 40, 2.6], [228, 16, 1.7], [262, 54, 1.8], [298, 28, 2.4], [334, 48, 1.6], [180, 72, 1.4], [312, 78, 1.5],
];
/** Pirogue à balancier (vaʻa) vue de côté, 60 × 40, ligne de flottaison à y = 30. */
export const VAA = { coque: 'M2 27C14 33 44 33 58 25C54 35 44 38 30 38C16 38 7 34 2 27Z', voile: 'M29 28C22 18 24 8 36 1C44 10 44 21 32 28Z', mat: 'M29.4 1.5H31V30H29.4Z', balancier: 'M10 36.4H50V38.2H10Z' };
