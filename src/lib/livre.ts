import type { PageLivre } from '@/domain/livre';

/** Le livre se dessine dans le navigateur : la web app est la seule version utilisée. Voir livre.web.ts. */
export const LIVRE_POSSIBLE: boolean = false;
export interface Livre {
  pdf: Blob;
  apercus: string[];
}
const absent = () => Promise.reject(new Error('Ouvre Tere dans le navigateur pour fabriquer le livre.'));

export const mesureur = async (): Promise<(texte: string, largeur: number) => string[]> => (t) => [t];
export const fabriquer = (_pages: PageLivre[], _titre: string, _avance: (n: number) => void, _continuer: () => boolean): Promise<Livre | null> => absent();
export const imageDe = (_page: PageLivre): Promise<Blob> => absent();
export const partager = (_b: Blob, _nom: string): Promise<void> => absent();
export const oublier = (_l: Livre): void => {};
