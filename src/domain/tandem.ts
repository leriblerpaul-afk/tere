import type { Item, Trip } from '@/data/tables';
import { addDays, dayOf } from '@/lib/dates';
import { toUtcMinutes } from '@/lib/tz';
import { uuid5 } from '@/lib/uuid5';

import { upcoming, type AnyTask } from './tasks';

/**
 * Échéances du voyage dans le calendrier de Tandem, l'autre app de l'espace à deux.
 * Ce lot les distingue des vrais événements : même valeur que `TAHITI_LOT` dans Tandem (src/lib/tahiti.ts).
 */
export const TAHITI_LOT = '7e4e7a41-7171-4a5e-9c0e-7a4171000001';
/** Minutes avant 9 h le jour dit : 1 jour et 5 jours. */
const RAPPELS = '1440,7200';
const NOTE = 'Échéance du voyage, gérée dans Tere : coche-la ou change sa date là-bas, le calendrier suit.';

export interface EvenementTandem {
  id: string;
  couple_id: string;
  title: string;
  notes: string;
  start_at: string;
  end_at: string;
  all_day: true;
  visibility: 'shared';
  batch_id: string;
  reminders: string;
  deleted_at: string | null;
}

/** Minuit à Paris : Tandem range ainsi un événement sur toute la journée. */
const minuit = (day: string) => new Date(toUtcMinutes(day, 'Europe/Paris') * 60_000).toISOString();

/** Ce que le calendrier doit montrer : tâches pas encore faites et fins d'annulation gratuite, à partir d'aujourd'hui. */
export function echeances(tasks: AnyTask[], items: Item[], trip: Pick<Trip, 'id' | 'couple_id' | 'leave_on' | 'start_on'>, today: string, name: (id: string) => string): EvenementTandem[] {
  const ev = (ref: string, day: string, title: string, pour: string | null): EvenementTandem => ({
    id: uuid5(trip.id, 'tandem', ref),
    couple_id: trip.couple_id,
    title: `🌺 ${title}`.slice(0, 120),
    notes: pour ? `Pour ${pour}. ${NOTE}` : NOTE,
    start_at: minuit(day),
    end_at: minuit(addDays(day, 1)),
    all_day: true,
    visibility: 'shared',
    batch_id: TAHITI_LOT,
    reminders: RAPPELS,
    deleted_at: null,
  });
  return [
    ...upcoming(tasks, trip).filter((x) => x.due >= today).map(({ task, due }) => ev(task.id, due, task.title, task.assignee === 'both' ? null : name(task.assignee))),
    ...items
      .filter((i) => i.cancel_before && i.status !== 'idee' && dayOf(i.cancel_before) >= today)
      .map((i) => ev(`annulation-${i.id}`, dayOf(i.cancel_before!), `Annulation gratuite : ${i.title}`, null)),
  ].sort((a, b) => a.id.localeCompare(b.id));
}

export const signature = (e: Pick<EvenementTandem, 'title' | 'notes' | 'start_at'>) => `${new Date(e.start_at).getTime()}|${e.title}|${e.notes}`;

/**
 * Lignes à écrire pour que le calendrier corresponde. Ne touche qu'aux événements de ce lot.
 * - retiré à la main dans Tandem : il reste retiré, tant que l'échéance ne change pas ;
 * - tâche faite ou supprimée : l'événement à venir disparaît, un événement passé reste.
 * @param vues dernières signatures écrites ou constatées par ce téléphone ('' = retiré par Tere).
 */
export function ecarts(voulu: EvenementTandem[], serveur: EvenementTandem[], vues: Record<string, string>, today: string, now: string): EvenementTandem[] {
  const la = new Map(serveur.map((e) => [e.id, e]));
  const out: EvenementTandem[] = [];
  for (const e of voulu) {
    const s = la.get(e.id);
    const vue = vues[e.id];
    if (!s) out.push(e);
    else if (s.deleted_at) {
      if (vue !== undefined && vue !== signature(e)) out.push(e);
    } else if (signature(s) !== signature(e)) out.push(e);
  }
  const garde = new Set(voulu.map((e) => e.id));
  const depuis = new Date(minuit(today)).getTime();
  for (const s of serveur) if (!s.deleted_at && !garde.has(s.id) && new Date(s.start_at).getTime() >= depuis) out.push({ ...s, deleted_at: now });
  return out;
}
