import type { Lieu } from '@/domain/explorer';

/** Android : la carte détaillée n'existe que dans la version web (voir docs/DECISIONS.md). */
export const CARTE_POSSIBLE = false;
export async function fondDeCarte(_ile: string): Promise<ArrayBuffer> {
  throw new Error('Carte détaillée indisponible ici.');
}
export async function lieuxDe(_ile: string): Promise<Lieu[]> {
  return [];
}
/** Îles dont la carte n'est pas encore sur ce téléphone. */
export async function cartesAbsentes(_iles: string[]): Promise<string[]> {
  return [];
}
export async function telechargerCarte(_ile: string): Promise<void> {}
