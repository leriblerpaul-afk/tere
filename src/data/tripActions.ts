import { uuid5 } from '@/lib/uuid5';

import type { LocalStore } from './local';
import type { Trip } from './tables';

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
