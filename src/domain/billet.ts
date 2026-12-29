import type { Item } from '@/data/tables';
import { addDays, dayOf, daysBetween, shortDate, timeOf } from '@/lib/dates';
import { localAt, toUtcMinutes } from '@/lib/tz';

import { transportMode } from './items';

const JOUR = 1440;
/** Sans heure d'arrivée, un trajet reste affiché trois heures après son départ. */
const DUREE = 180;

export interface Billet {
  item: Item;
  /** « Aujourd’hui », « Demain »… dans l'heure du lieu de départ. */
  jour: string;
  /** Minutes avant le départ ; null si l'heure n'est pas connue, négatif une fois parti. */
  dans: number | null;
}

/** Vols, ferries et navettes à prendre dans les 24 heures, ou en cours, dans l'ordre. */
export function billetsDuMoment(items: Item[], now: Date): Billet[] {
  const t = Math.floor(now.getTime() / 60_000);
  return items
    .filter((i) => i.type === 'transport' && i.starts_at && i.status !== 'idee' && transportMode(i) !== 'voiture')
    .map((item) => {
      const debut = toUtcMinutes(item.starts_at!, item.tz);
      const heure = !!timeOf(item.starts_at);
      const fin = !heure ? toUtcMinutes(addDays(dayOf(item.starts_at!), 1), item.tz) : timeOf(item.ends_at) ? toUtcMinutes(item.ends_at!, item.end_tz ?? item.tz) : debut + DUREE;
      const ecart = daysBetween(dayOf(localAt(item.tz ?? 'Pacific/Tahiti', now)), dayOf(item.starts_at!));
      return { item, debut, fin, jour: ecart === 0 ? 'Aujourd’hui' : ecart === 1 ? 'Demain' : shortDate(item.starts_at!), dans: heure ? debut - t : null };
    })
    .filter((b) => t < b.fin && b.debut - t <= JOUR)
    .sort((a, b) => a.debut - b.debut)
    .map(({ item, jour, dans }) => ({ item, jour, dans }));
}

/** « dans 3 h 20 », « dans 45 min », « en route ». Vide sans heure connue. */
export function attente(dans: number | null): string {
  if (dans === null) return '';
  if (dans <= 0) return 'en route';
  const h = Math.floor(dans / 60);
  const m = dans % 60;
  return `dans ${h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`}`;
}
