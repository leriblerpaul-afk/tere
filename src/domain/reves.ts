import type { Item, Trip } from '@/data/tables';
import { uuid5 } from '@/lib/uuid5';

import { detail } from './items';

/**
 * La liste de rêves : des éléments à part, reconnus par `details.reve`. Ils gardent ainsi leurs photos
 * et leur synchro, sans colonne en plus. `details.fait` est le jour où le rêve s'est réalisé.
 */
export const estReve = (i: Pick<Item, 'details'>) => i.details?.reve === true;
export const faitLe = (i: Pick<Item, 'details'>): string | null => detail(i, 'fait') || null;

/** Proposés, jamais imposés : un toucher les ajoute. */
const PROPOSES: { ref: string; titre: string; baleines?: boolean }[] = [
  { ref: 'raie', titre: 'Nager avec une raie' },
  { ref: 'baleine', titre: 'Voir une baleine', baleines: true },
  { ref: 'poisson-cru', titre: 'Goûter le poisson cru au lait de coco' },
  { ref: 'motu', titre: 'Passer une nuit sur un motu' },
  { ref: 'pirogue', titre: 'Monter dans une pirogue' },
  { ref: 'etoiles', titre: 'Regarder les étoiles depuis la plage' },
  { ref: 'aube', titre: 'Se lever pour voir le jour arriver sur le lagon' },
  { ref: 'fleurs', titre: 'Porter une couronne de fleurs' },
  { ref: 'mot', titre: 'Dire trois mots de tahitien et se faire comprendre' },
  { ref: 'sommet', titre: 'Voir une île depuis tout en haut' },
];

export const reveId = (tripId: string, ref: string) => uuid5(tripId, 'reve', ref);

/** Propositions pas encore choisies. Les baleines ne sont proposées qu'à leur saison. */
export function reveProposes(trip: Pick<Trip, 'id' | 'start_on' | 'end_on'>, reves: Pick<Item, 'id'>[], saison: boolean) {
  const pris = new Set(reves.map((r) => r.id));
  return PROPOSES.filter((p) => !p.baleines || saison).map((p) => ({ id: reveId(trip.id, p.ref), titre: p.titre })).filter((p) => !pris.has(p.id));
}

/** Ceux qui restent à vivre d'abord, puis les réalisés dans l'ordre où ils l'ont été. */
export const trierReves = (reves: Item[]): Item[] =>
  [...reves].sort((a, b) => (faitLe(a) ?? '').localeCompare(faitLe(b) ?? '') || (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id.localeCompare(b.id));
