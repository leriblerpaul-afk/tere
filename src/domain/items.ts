import type { Item, ItemStatus, ItemType, Stage } from '@/data/tables';
import { dayOf, daysBetween, timeOf } from '@/lib/dates';

export const TYPE_LABEL: Record<ItemType, string> = { hebergement: 'Hébergement', transport: 'Transport', activite: 'Activité', repas: 'Repas', note: 'Note' };
export const STATUS_LABEL: Record<ItemStatus, string> = { idee: 'Idée', choisi: 'Choisi', reserve: 'Réservé', paye: 'Payé' };
export const TYPES = Object.keys(TYPE_LABEL) as ItemType[];
export const STATUSES = Object.keys(STATUS_LABEL) as ItemStatus[];

export const isDated = (i: Pick<Item, 'starts_at'>) => !!i.starts_at;
export const isBooked = (i: Pick<Item, 'status'>) => i.status === 'reserve' || i.status === 'paye';

/** Nuits d'un hébergement (au moins 1 pour un prix par nuit). */
export function itemNights(i: Pick<Item, 'starts_at' | 'ends_at'>): number {
  return i.starts_at && i.ends_at ? Math.max(0, daysBetween(i.starts_at, i.ends_at)) : 0;
}

/** Nuits comptées pour le prix : celles de l'élément, sinon celles de son étape. */
export function pricedNights(i: Item, stages: Stage[]): number {
  const own = itemNights(i);
  if (own) return own;
  const s = stages.find((x) => x.id === i.stage_id);
  return s ? Math.max(1, daysBetween(s.arrive_on, s.depart_on)) : 1;
}

/** Ordre dans une journée : sans heure d'abord, puis par heure. */
export function byTime(a: Item, b: Item): number {
  return (timeOf(a.starts_at) ?? '').localeCompare(timeOf(b.starts_at) ?? '') || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

/** Étape d'un jour : la sienne, sinon celle dont les dates contiennent ce jour (l'arrivée l'emporte sur le départ). */
export function stageOfDay(stages: Stage[], day: string): Stage | null {
  return stages.find((s) => s.arrive_on <= day && day < s.depart_on) ?? stages.find((s) => s.depart_on === day) ?? null;
}
export function stageOfItem(i: Item, stages: Stage[]): Stage | null {
  return stages.find((s) => s.id === i.stage_id) ?? (i.starts_at ? stageOfDay(stages, dayOf(i.starts_at)) : null);
}

export const itemsOfDay = (items: Item[], day: string) => items.filter((i) => i.starts_at && dayOf(i.starts_at) === day).sort(byTime);
/** Hébergement de la nuit qui commence ce jour-là. */
export const lodgingOfNight = (items: Item[], day: string) =>
  items.filter((i) => i.type === 'hebergement' && i.starts_at && dayOf(i.starts_at) <= day && day < (i.ends_at ? dayOf(i.ends_at) : dayOf(i.starts_at) + '~'));

export type Mode = 'avion' | 'ferry' | 'voiture' | 'navette' | 'autre';
export const MODE_LABEL: Record<Mode, string> = { avion: 'Avion', ferry: 'Ferry', voiture: 'Voiture', navette: 'Navette', autre: 'Trajet' };
export function transportMode(i: Pick<Item, 'details' | 'title'>): Mode {
  const raw = `${i.details?.mode ?? ''} ${i.title}`.toLowerCase();
  if (/avion|\bvol\b|air tahiti|air moana/.test(raw)) return 'avion';
  if (/ferry|bateau|apetahi|catamaran/.test(raw)) return 'ferry';
  if (/navette|transfert|taxi/.test(raw)) return 'navette';
  if (/voiture|location|scooter/.test(raw)) return 'voiture';
  return 'autre';
}
export const detail = (i: Pick<Item, 'details'>, key: string): string => {
  const v = i.details?.[key];
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
};
