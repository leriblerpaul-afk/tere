import { ile } from '@/content/iles';
import type { Item, Stage, Trip } from '@/data/tables';
import { addDays, dayOf, daysBetween } from '@/lib/dates';
import { distanceKm } from '@/lib/geo';
import { localAt, TAHITI } from '@/lib/tz';

import { byTime, isBooked, stageOfDay, transportMode } from './items';
import { byArrival } from './stages';

export type Moment = 'avant' | 'pendant' | 'apres';

/** Où en est le voyage. Avant le départ on compte en heure de Paris, sur place en heure de l'île. */
export function momentOf(trip: Pick<Trip, 'leave_on' | 'start_on' | 'end_on' | 'home_on'>, now: Date): { moment: Moment; today: string; days: number } {
  const leave = trip.leave_on ?? trip.start_on;
  const paris = dayOf(localAt('Europe/Paris', now));
  if (paris < leave) return { moment: 'avant', today: paris, days: daysBetween(paris, leave) };
  const there = dayOf(localAt(TAHITI, now));
  if (there > trip.end_on) return { moment: 'apres', today: paris, days: 0 };
  // Le jour du départ, il est encore la veille à Tahiti : on montre la journée du billet.
  return { moment: 'pendant', today: there < leave ? leave : there, days: 0 };
}

/** Étape à laquelle appartient un élément daté : la sienne, sinon celle du jour. */
export function ownerOf(i: Item, stages: Stage[]): Stage | null {
  if (!i.starts_at) return null;
  const own = stages.find((s) => s.id === i.stage_id);
  if (own) return own;
  return stageOfDay(stages, dayOf(i.starts_at));
}

export interface Leg {
  /** Étape qui suit ce trajet ; null après la dernière. */
  before: Stage | null;
  after: Stage | null;
  items: Item[];
}

const crossing = (i: Item) => i.type === 'transport' && transportMode(i) !== 'voiture';

/**
 * Le fil : avant chaque étape, les trajets qui y mènent, et tout ce qui tombe hors des étapes.
 * Un trajet du jour d'arrivée est montré entre les deux cartes, le reste dans les journées.
 */
export function legs(allStages: Stage[], items: Item[]): Leg[] {
  const stages = byArrival(allStages);
  const dated = items.filter((i) => i.starts_at);
  const used = new Set<string>();
  const out: Leg[] = [];
  for (let k = 0; k <= stages.length; k++) {
    const after = stages[k - 1] ?? null;
    const before = stages[k] ?? null;
    const from = after?.depart_on ?? '0000-01-01';
    const to = before?.arrive_on ?? '9999-12-31';
    const list = dated.filter((i) => {
      if (used.has(i.id)) return false;
      const d = dayOf(i.starts_at!);
      const inGap = (d > from || !after) && (d < to || !before) && !stages.some((s) => s.arrive_on <= d && d <= s.depart_on);
      const edge = crossing(i) && ((!!before && d === to && (!after || from === to || i.stage_id !== after.id)) || (!!after && d === from));
      return inGap || edge;
    });
    list.forEach((i) => used.add(i.id));
    out.push({ after, before, items: list.sort((a, b) => a.starts_at!.localeCompare(b.starts_at!) || byTime(a, b)) });
  }
  return out;
}

/** Journées d'une étape, plus ce qui lui est rattaché mais tombe en dehors de ses dates. */
export function stageDays(stage: Stage, stages: Stage[], items: Item[]): { days: { day: string; items: Item[] }[]; outside: Item[] } {
  const mine = items.filter((i) => i.starts_at && ownerOf(i, stages)?.id === stage.id);
  const days = Array.from({ length: daysBetween(stage.arrive_on, stage.depart_on) + 1 }, (_, k) => {
    const day = addDays(stage.arrive_on, k);
    return { day, items: mine.filter((i) => dayOf(i.starts_at!) === day).sort(byTime) };
  });
  return { days, outside: mine.filter((i) => dayOf(i.starts_at!) < stage.arrive_on || dayOf(i.starts_at!) > stage.depart_on).sort((a, b) => a.starts_at!.localeCompare(b.starts_at!)) };
}

/** Statut d'ensemble d'une étape, d'après ses hébergements (sinon tous ses éléments). */
export function stageStatus(items: Item[]): 'idee' | 'choisi' | 'reserve' | 'paye' | null {
  const beds = items.filter((i) => i.type === 'hebergement');
  const list = beds.length ? beds : items.filter((i) => i.type !== 'note');
  if (list.length === 0) return null;
  const order = ['idee', 'choisi', 'reserve', 'paye'] as const;
  return order[Math.min(...list.map((i) => order.indexOf(i.status)))];
}

/** Réservations : ce qui se réserve (hors notes et simples idées) et ce qui l'est déjà. */
export function bookings(items: Item[]): { done: number; total: number } {
  const list = items.filter((i) => i.starts_at && i.type !== 'note' && i.status !== 'idee');
  return { done: list.filter(isBooked).length, total: list.length };
}

/** Distance à vol d'oiseau entre les étapes. */
export function tripKm(stages: Stage[]): number {
  const pts = byArrival(stages).map((s) => (s.lat !== null && s.lng !== null ? { lat: s.lat, lng: s.lng } : ile(s.island)));
  return Math.round(pts.slice(1).reduce((t, p, i) => t + distanceKm(pts[i], p), 0));
}
