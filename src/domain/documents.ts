import type { TripFile } from '@/data/files';

/** Deux classeurs communs au voyage ; le reste est rattaché à une réservation. */
export const IDENTITE = 'identite';
export const PAPIERS = 'papiers';

/** Une pièce d'identité reste par défaut sur ce téléphone seulement. */
export const estIdentite = (nom: string) => /passe?port|identit|\bcni\b|\bvisa\b|\besta\b|permis|carte[ _-]?vitale|naissance|livret/i.test(nom.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

export function etat(f: Pick<TripFile, 'private' | 'pending' | 'failed'>, ici: boolean): string {
  if (f.private) return 'Uniquement sur ce téléphone';
  if (f.failed) return 'Envoi impossible, gardé ici';
  if (f.pending) return 'En attente d’envoi';
  return ici ? 'Lisible hors ligne' : 'Pas encore sur ce téléphone';
}
