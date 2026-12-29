import type { LocalFile } from '@/data/files';

/** Enregistrement par le navigateur : voir vocal.web.ts. */
export const VOCAL_POSSIBLE = (): boolean => false;
export const DUREE_MAX = 60;
export interface Prise {
  finir: () => Promise<{ fichier: LocalFile; secondes: number } | null>;
  annuler: () => void;
}
export const enregistrer = (): Promise<Prise> => Promise.reject(new Error('Ouvre Tere dans le navigateur pour enregistrer un vocal.'));
export interface Lecture {
  arreter: () => void;
}
export const ecouter = (_uri: string, _fin: () => void): Promise<Lecture> => Promise.reject(new Error('Ouvre Tere dans le navigateur pour écouter ce vocal.'));
