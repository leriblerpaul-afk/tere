import { ile } from '@/content/iles';
import { isBooked } from '@/domain/items';
import { nextStageDates, shiftedItems, type StageDates } from '@/domain/stages';
import { daysBetween } from '@/lib/dates';
import { newId } from '@/lib/id';
import { uuid5 } from '@/lib/uuid5';

import { nowIso, type LocalStore } from './local';
import type { Item, Stage, Trip } from './tables';

type Row = Record<string, unknown> & { id: string };

export interface TripDates {
  leave_on: string | null;
  start_on: string;
  end_on: string;
  home_on: string | null;
}

/** Un voyage par espace, avec le même identifiant sur les deux téléphones. */
export const tripIdFor = (coupleId: string) => uuid5(coupleId, 'tere', 'voyage');

export async function createTrip(store: LocalStore, dates: TripDates, title = 'Polynésie'): Promise<string> {
  const id = tripIdFor(store.couple!);
  await store.save('tere_trips', [{ id, title, ...dates, deleted_at: null }]);
  return id;
}

export const updateTrip = (store: LocalStore, trip: Trip, patch: Partial<Trip>) => store.save('tere_trips', [{ ...(patch as object), id: trip.id }]);

/** Jour de départ de la maison : c'est de lui que partent toutes les échéances. */
export const departureDay = (t: Pick<Trip, 'leave_on' | 'start_on'>) => t.leave_on ?? t.start_on;

/** Dates incohérentes, en clair ; null si tout va bien. */
export function datesProblem(d: { leave_on: string | null; start_on: string | null; end_on: string | null; home_on: string | null }): string | null {
  if (!d.start_on || !d.end_on) return 'Il faut au moins le jour d’arrivée et le jour de départ de Tahiti.';
  if (d.end_on < d.start_on) return 'Le départ de Tahiti est avant l’arrivée.';
  if (d.leave_on && d.leave_on > d.start_on) return 'Le départ de la maison est après l’arrivée à Tahiti.';
  if (d.home_on && d.home_on < d.end_on) return 'Le retour à la maison est avant le départ de Tahiti.';
  return null;
}

/** Enregistre de nouvelles dates d'étapes, avec les éléments non réservés qu'elles emmènent. */
export async function moveStages(store: LocalStore, before: Stage[], items: Item[], next: StageDates[]): Promise<void> {
  const stageRows: Row[] = [];
  const itemRows: Row[] = [];
  for (const s of next) {
    const old = before.find((x) => x.id === s.id);
    if (!old || (old.arrive_on === s.arrive_on && old.depart_on === s.depart_on)) continue;
    stageRows.push({ id: s.id, arrive_on: s.arrive_on, depart_on: s.depart_on });
    itemRows.push(...shiftedItems(items, s.id, daysBetween(old.arrive_on, s.arrive_on)));
  }
  if (stageRows.length) await store.saveAll([{ table: 'tere_stages', rows: stageRows }, { table: 'tere_items', rows: itemRows }]);
}

export async function addStage(store: LocalStore, trip: Trip, stages: Stage[], island: string, nights: number): Promise<string> {
  const id = newId();
  const i = ile(island);
  await store.save('tere_stages', [{ id, trip_id: trip.id, island, name: i.nom, lat: i.lat, lng: i.lng, ...nextStageDates(stages, trip.start_on, nights) }]);
  return id;
}

/** Retire une étape : ce qui est réservé garde ses dates, le reste retourne dans Idées. */
export async function removeStage(store: LocalStore, stage: Stage, items: Item[]): Promise<void> {
  const mine = items.filter((i) => i.stage_id === stage.id);
  await store.saveAll([
    { table: 'tere_items', rows: mine.map((i) => (isBooked(i) ? { id: i.id, stage_id: null } : { id: i.id, stage_id: null, starts_at: null, ends_at: null, status: 'idee', details: { ...i.details, ile: stage.island } })) },
    { table: 'tere_stages', rows: [{ id: stage.id, deleted_at: nowIso() }] },
  ]);
}
