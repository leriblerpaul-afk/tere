import type { TripFile } from '@/data/files';
import type { Item, Journal, Stage, Trip } from '@/data/tables';

import type { Chiffre } from './chiffres';
import { stageOfDay } from './items';
import { faitLe, trierReves } from './reves';
import { byArrival } from './stages';
import { joursRacontes } from './souvenirs';

/** Mise en page du livre, en points A4. Pur : la mesure des textes est fournie par le dessin. */
export const PAGE = { w: 595.28, h: 841.89, marge: 50, haut: 58, bas: 784 };
export const LARGEUR = PAGE.w - 2 * PAGE.marge;
export const INTERLIGNE = 20;
const ECART = 8;
/** Avec un texte à suivre, les photos laissent au moins un tiers de la page. */
const PHOTOS_AVEC_TEXTE = 400;

export interface Cadre<T> {
  photo: T;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface LigneTexte {
  texte: string;
  gras: boolean;
  y: number;
}
export type PageLivre =
  | { genre: 'couverture'; titre: string; stages: Stage[]; prenoms: string; de: string; a: string }
  | { genre: 'carte'; stages: Stage[]; items: Item[] }
  | { genre: 'etape'; stage: Stage; numero: number }
  | { genre: 'jour'; day: string; lieu: string; island: string | null; suite: boolean; cadres: Cadre<TripFile>[]; lignes: LigneTexte[] }
  | { genre: 'reves'; reves: { titre: string; day: string; cadre: Cadre<TripFile> | null; y: number }[]; suite: boolean }
  | { genre: 'chiffres'; chiffres: Chiffre[] }
  | { genre: 'fin'; mot: string; traduction: string; stage: Stage | null };

const ratio = (f: Pick<TripFile, 'width' | 'height'>) => (f.width && f.height ? Math.min(2.4, Math.max(0.45, f.width / f.height)) : 4 / 3);

/** Combien de photos par rangée : 1, 2, 1+2, 2+2, 2+3, 2+2+2. */
const RANGEES: Record<number, number[]> = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 3], 6: [2, 2, 2] };

/** Photos en rangées de même hauteur, jamais recadrées. Trop hautes, elles rapetissent ensemble et se centrent. */
export function mosaique<T extends Pick<TripFile, 'width' | 'height'>>(photos: T[], y: number, hauteur: number): { cadres: Cadre<T>[]; bas: number } {
  if (!photos.length) return { cadres: [], bas: y };
  let k = 0;
  const rangees = RANGEES[photos.length].map((n) => photos.slice(k, (k += n)));
  const hauteurs = rangees.map((r) => (LARGEUR - ECART * (r.length - 1)) / r.reduce((t, p) => t + ratio(p), 0));
  const vides = ECART * (rangees.length - 1);
  const f = Math.min(1, (hauteur - vides) / hauteurs.reduce((a, b) => a + b, 0));
  const cadres: Cadre<T>[] = [];
  let top = y;
  rangees.forEach((r, i) => {
    const h = hauteurs[i] * f;
    const large = r.reduce((t, p) => t + ratio(p) * h, 0) + ECART * (r.length - 1);
    let x = (PAGE.w - large) / 2;
    for (const photo of r) {
      const w = ratio(photo) * h;
      cadres.push({ photo, x, y: top, w, h });
      x += w + ECART;
    }
    top += h + ECART;
  });
  return { cadres, bas: top - ECART };
}

type Couper = (texte: string, largeur: number) => string[];

/** Une journée : l'en-tête, des photos, les mots de chacun, puis les photos restantes. Rien n'est coupé ni perdu. */
export function pagesDuJour({ day, lieu, island }: { day: string; lieu: string; island: string | null }, photos: TripFile[], textes: { auteur: string; texte: string }[], couper: Couper): Extract<PageLivre, { genre: 'jour' }>[] {
  const lignes = textes.flatMap(({ auteur, texte }, n) => [
    ...(n ? [{ texte: '', gras: false }] : []),
    { texte: auteur, gras: true },
    ...texte.trim().split('\n').flatMap((p) => (p.trim() ? couper(p.trim(), LARGEUR) : [''])).map((t) => ({ texte: t, gras: false })),
  ]);
  const pages: Extract<PageLivre, { genre: 'jour' }>[] = [];
  const debut = (suite: boolean) => (suite ? PAGE.haut + 30 : PAGE.haut + 72);
  const ouvrir = () => {
    const p = { genre: 'jour' as const, day, lieu, island, suite: pages.length > 0, cadres: [] as Cadre<TripFile>[], lignes: [] as LigneTexte[] };
    pages.push(p);
    return p;
  };
  let page = ouvrir();
  const n = lignes.length ? Math.min(4, photos.length) : Math.min(6, photos.length);
  const haut = debut(false);
  const m = mosaique(photos.slice(0, n), haut, lignes.length ? PHOTOS_AVEC_TEXTE : PAGE.bas - haut);
  page.cadres = m.cadres;
  let y = n ? m.bas + 34 : haut + 14;
  lignes.forEach((l, i) => {
    // Un prénom ne reste jamais seul en bas de page.
    const besoin = l.gras && i < lignes.length - 1 ? INTERLIGNE : 0;
    if (y + besoin > PAGE.bas) {
      page = ouvrir();
      y = debut(true) + 14;
      if (!l.texte) return;
    }
    page.lignes.push({ ...l, y });
    y += INTERLIGNE;
  });
  for (let k = n; k < photos.length; k += 6) {
    page = ouvrir();
    page.cadres = mosaique(photos.slice(k, k + 6), debut(true), PAGE.bas - debut(true)).cadres;
  }
  return pages;
}

const PAR_PAGE = 4;
export function pagesDesReves(reves: Item[], files: TripFile[]): Extract<PageLivre, { genre: 'reves' }>[] {
  const faits = trierReves(reves).filter(faitLe);
  const haut = PAGE.haut + 76;
  const h = (PAGE.bas - haut) / PAR_PAGE;
  const out: Extract<PageLivre, { genre: 'reves' }>[] = [];
  for (let k = 0; k < faits.length; k += PAR_PAGE)
    out.push({
      genre: 'reves',
      suite: k > 0,
      reves: faits.slice(k, k + PAR_PAGE).map((r, i) => {
        const photo = files.find((f) => f.owner_kind === 'item' && f.owner_id === r.id && f.kind === 'photo' && !f.credit);
        const y = haut + i * h;
        const w = photo ? Math.min(210, ratio(photo) * (h - 18)) : 0;
        return { titre: r.title, day: faitLe(r)!, y, cadre: photo ? { photo, x: PAGE.marge, y, w, h: w / ratio(photo) } : null };
      }),
    });
  return out;
}

export interface Contenu {
  trip: Trip;
  stages: Stage[];
  items: Item[];
  reves: Item[];
  journal: Journal[];
  files: TripFile[];
  prenoms: string[];
  auteur: (id: string) => string;
  chiffres: Chiffre[];
  mot: { reo: string; fr: string };
}

/** Toutes les pages, dans l'ordre du voyage. Une étape sans souvenir n'a pas de page. */
export function composer(c: Contenu, couper: Couper): PageLivre[] {
  const stages = byArrival(c.stages);
  const jours = joursRacontes(c.journal, c.files);
  const pages: PageLivre[] = [{ genre: 'couverture', titre: c.trip.title, stages, prenoms: c.prenoms.join(' et '), de: c.trip.start_on, a: c.trip.end_on }];
  if (stages.length) pages.push({ genre: 'carte', stages, items: c.items });
  let vu: string | null = null;
  for (const j of jours) {
    const s = stageOfDay(stages, j.day);
    if (s && s.id !== vu) {
      pages.push({ genre: 'etape', stage: s, numero: stages.indexOf(s) + 1 });
      vu = s.id;
    }
    const textes = c.journal.filter((p) => p.day === j.day && p.text.trim()).sort((a, b) => a.user_id.localeCompare(b.user_id)).map((p) => ({ auteur: c.auteur(p.user_id), texte: p.text }));
    pages.push(...pagesDuJour({ day: j.day, lieu: s?.name ?? 'En route', island: s?.island ?? null }, j.photos.filter((f) => !f.credit), textes, couper));
  }
  pages.push(...pagesDesReves(c.reves, c.files));
  if (c.chiffres.length) pages.push({ genre: 'chiffres', chiffres: c.chiffres });
  pages.push({ genre: 'fin', mot: c.mot.reo, traduction: c.mot.fr, stage: stages.at(-1) ?? null });
  return pages;
}

/** Photos utilisées par le livre, à avoir sur ce téléphone avant de le fabriquer. */
export const photosDuLivre = (pages: PageLivre[]): TripFile[] => pages.flatMap((p) => (p.genre === 'jour' ? p.cadres.map((x) => x.photo) : p.genre === 'reves' ? p.reves.flatMap((r) => (r.cadre ? [r.cadre.photo] : [])) : []));

