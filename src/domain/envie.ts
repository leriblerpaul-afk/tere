import { DECOUVERTES } from '@/content/decouvertes';
import { ile, type Ile } from '@/content/iles';
import type { Item, Source, Stage } from '@/data/tables';
import { dayNumber } from '@/lib/dates';

import { isBooked } from './items';
import { byArrival } from './stages';

/** Au-delà, l'île reste tout petite à l'horizon. */
const LOIN = 300;

/** 0 = très loin du départ, 1 = la dernière semaine. Fait grandir l'île et avancer la pirogue. */
export const approche = (jours: number): number => Math.min(1, Math.max(0, 1 - (jours - 7) / (LOIN - 7)));

export interface IleSemaine {
  ile: Ile;
  /** Étape du voyage sur cette île, s'il y en a une. */
  etape: Stage | null;
  fait: string | null;
  source: Source | null;
}

/** L'île à découvrir cette semaine : celles du voyage à tour de rôle, avec un fait différent à chaque passage. */
export function ileDeLaSemaine(stages: Stage[], today: string): IleSemaine {
  // Le 1er janvier 1970 était un jeudi : +3 fait commencer les semaines le lundi.
  const semaine = Math.floor((dayNumber(today) + 3) / 7);
  const voyage = [...new Set(byArrival(stages).map((s) => s.island))];
  const liste = voyage.length ? voyage : Object.keys(DECOUVERTES);
  const id = liste[semaine % liste.length];
  const d = DECOUVERTES[id];
  return {
    ile: ile(id),
    etape: stages.find((s) => s.island === id) ?? null,
    fait: d ? d.faits[Math.floor(semaine / liste.length) % d.faits.length] : null,
    source: d?.source ?? null,
  };
}

/** Ce qui est réservé, les lignes touchées en dernier d'abord. */
export const derniersReserves = (items: Item[], n = 3): Item[] =>
  items
    .filter((i) => i.starts_at && i.type !== 'note' && isBooked(i))
    .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? '') || a.id.localeCompare(b.id))
    .slice(0, n);
