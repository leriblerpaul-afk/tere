import { ile } from '@/content/iles';
import { SRC, VERIFIE_LE } from '@/content/sources';
import { TACHES, type Contexte } from '@/content/taches';
import type { Item, Source, Stage, Task, Theme, Trip } from '@/data/tables';
import { addDays, dayOf, shortDate } from '@/lib/dates';

import { taskIdFor } from './exchange';
import { detail, transportMode } from './items';

export const LISTS: { value: Task['list']; label: string; emoji: string }[] = [
  { value: 'avant', label: 'À faire', emoji: '✅' },
  { value: 'valise', label: 'Valises', emoji: '🧳' },
  { value: 'depart', label: 'Juste avant', emoji: '⏰' },
  { value: 'retour', label: 'Avant de rentrer', emoji: '🐚' },
];
export const THEME_ORDER: Theme[] = ['papiers', 'reservations', 'sante', 'assurance', 'argent', 'telephone', 'maison'];

export interface FamilleTaches {
  id: 'admin' | 'reserver' | 'preparer';
  titre: string;
  sous: string;
  emoji: string;
  themes: Theme[];
  /** Île dont la famille prend le tissu. */
  tissu: string;
}
/** Les démarches d'un côté, les réservations de l'autre, et ce qu'on prépare chez soi. */
export const FAMILLES: FamilleTaches[] = [
  { id: 'admin', titre: 'Administratif', sous: 'Papiers, assurance, argent', emoji: '🗂️', themes: ['papiers', 'assurance', 'argent'], tissu: 'moorea' },
  { id: 'reserver', titre: 'À réserver', sous: 'Vols, logements, sorties', emoji: '✈️', themes: ['reservations'], tissu: 'tahiti' },
  { id: 'preparer', titre: 'À préparer', sous: 'Santé, téléphone, maison', emoji: '🎒', themes: ['sante', 'telephone', 'maison', 'valise'], tissu: 'huahine' },
];

/** Une tâche du contenu de départ que personne n'a encore touchée : elle n'existe pas en base. */
export type AnyTask = Task & { origine?: 'contenu' };

export function contextOf(trip: Pick<Trip, 'start_on' | 'end_on'>, stages: Stage[], items: Item[]): Contexte {
  const live = items.filter((i) => i.type !== 'note');
  const has = (re: RegExp) => live.some((i) => re.test(`${i.title} ${i.notes ?? ''}`.toLowerCase()));
  const year = trip.start_on.slice(0, 4);
  return {
    plongee: has(/plong|bouteille/),
    rando: has(/rando|trek|sentier|marche en montagne|ascension/),
    bateau: live.some((i) => i.type === 'transport' && transportMode(i) === 'ferry'),
    avionIles: live.some((i) => i.type === 'transport' && transportMode(i) === 'avion'),
    baleines: trip.start_on <= `${year}-11-20` && trip.end_on >= `${year}-07-20`,
    tuamotu: stages.some((s) => ile(s.island).archipel === 'Tuamotu'),
  };
}

/**
 * Lignes enregistrées, complétées par le contenu de départ pas encore touché.
 * Le contenu n'est écrit en base qu'au premier changement : il peut donc évoluer avec l'app,
 * et deux téléphones hors ligne ne créent jamais de doublon (identifiants calculés).
 * @param rows toutes les lignes, supprimées comprises : une tâche retirée ne revient pas.
 */
export function mergeTasks(rows: Task[], trip: Pick<Trip, 'id' | 'couple_id' | 'start_on' | 'end_on'>, stages: Stage[], items: Item[], people: string[]): AnyTask[] {
  const known = new Set(rows.map((r) => r.id));
  const ctx = contextOf(trip, stages, items);
  const out: AnyTask[] = rows.filter((r) => !r.deleted_at);
  TACHES.forEach((t, k) => {
    if (t.si && !t.si(ctx)) return;
    for (const who of t.perso ? people : ['both']) {
      const ref = t.perso ? `${t.ref}:${who}` : t.ref;
      const id = taskIdFor(trip.id, ref);
      if (known.has(id)) continue;
      out.push({
        id, ref, couple_id: trip.couple_id, trip_id: trip.id, list: t.list, theme: t.theme, title: t.title, notes: t.notes ?? null, days_before: t.days_before ?? null,
        assignee: who, done_at: null, done_by: null, url: t.url ?? null, sources: t.sources ?? null, checked_on: t.sources ? VERIFIE_LE : null, sort_order: k, import_base: null, deleted_at: null, origine: 'contenu',
      } as unknown as AnyTask);
    }
  });
  return out.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.title.localeCompare(b.title));
}

/** Ligne à enregistrer : complète si la tâche n'existait que dans le contenu, sinon le seul changement. */
export function taskRow(t: AnyTask, patch: Partial<Task>): Partial<Task> & { id: string } {
  if (t.origine !== 'contenu') return { ...patch, id: t.id };
  const { origine: _o, couple_id: _c, ...full } = t;
  return { ...full, ...patch, id: t.id };
}

/** « 9 juil. », avec l'année seulement si ce n'est pas celle en cours. */
export const dueLabel = (day: string, today: string) => shortDate(day) + (day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`);

export const dueDay = (t: Pick<Task, 'days_before'>, trip: Pick<Trip, 'leave_on' | 'start_on'>): string | null => (t.days_before === null || t.days_before === undefined ? null : addDays(trip.leave_on ?? trip.start_on, -t.days_before));

/** Tâches d'avant le départ encore à faire, de la plus pressée à la plus lointaine. */
export function upcoming(tasks: AnyTask[], trip: Pick<Trip, 'leave_on' | 'start_on'>): { task: AnyTask; due: string }[] {
  return tasks
    .filter((t) => t.list === 'avant' && !t.done_at && t.days_before !== null)
    .map((task) => ({ task, due: dueDay(task, trip)! }))
    .sort((a, b) => a.due.localeCompare(b.due) || (a.task.sort_order ?? 0) - (b.task.sort_order ?? 0));
}

export const progress = (tasks: AnyTask[]) => ({ done: tasks.filter((t) => t.done_at).length, total: tasks.length });

export interface BagLimit {
  carrier: string;
  soute: number | null;
  cabine: number | null;
  note?: string;
  sources: Source[];
}
const CARRIERS: { re: RegExp; limit: BagLimit }[] = [
  { re: /air tahiti nui|\batn\b/i, limit: { carrier: 'Air Tahiti Nui', soute: 23, cabine: 10, note: 'En classe économique.', sources: [SRC.atn] } },
  { re: /air tahiti/i, limit: { carrier: 'Air Tahiti', soute: 23, cabine: 5, note: 'Billets standard, vols en Polynésie.', sources: [SRC.airTahitiSoute, SRC.airTahitiCabine] } },
  { re: /air moana/i, limit: { carrier: 'Air Moana', soute: 23, cabine: 5, note: 'Aucun bagage en soute avec le tarif Light.', sources: [SRC.airMoanaSoute, SRC.airMoanaCabine] } },
  { re: /apetahi/i, limit: { carrier: 'Apetahi Express', soute: 46, cabine: 15, note: 'Deux bagages en tout.', sources: [SRC.ferry] } },
  { re: /tauati|aremiti|tuatea/i, limit: { carrier: 'Tauati Ferry', soute: 23, cabine: 15, sources: [SRC.ferry] } },
];
export const REPERE_BAGAGE = CARRIERS[1].limit;

/** Franchises des transports du voyage. Une compagnie inconnue est signalée, jamais devinée. */
export function bagLimits(items: Item[]): { limits: BagLimit[]; unknown: Item[]; strictest: { soute: BagLimit | null; cabine: BagLimit | null } } {
  const limits = new Map<string, BagLimit>();
  const unknown: Item[] = [];
  for (const i of items) {
    if (i.type !== 'transport' || !['avion', 'ferry'].includes(transportMode(i))) continue;
    const text = `${detail(i, 'compagnie')} ${i.title}`;
    const typed = Number(/(\d+(?:[.,]\d+)?)\s*kg/i.exec(detail(i, 'bagages'))?.[1]?.replace(',', '.'));
    const c = CARRIERS.find((x) => x.re.test(text))?.limit;
    // La franchise notée sur le billet l'emporte sur la règle générale.
    if (typed) limits.set(i.id, { carrier: detail(i, 'compagnie') || i.title, soute: typed, cabine: c?.cabine ?? null, note: 'D’après ton billet.', sources: [] });
    else if (c) limits.set(c.carrier, c);
    else unknown.push(i);
  }
  const list = [...limits.values()];
  const min = (k: 'soute' | 'cabine') => list.filter((l) => l[k] !== null).sort((a, b) => a[k]! - b[k]!)[0] ?? null;
  return { limits: list, unknown, strictest: { soute: min('soute'), cabine: min('cabine') } };
}

export interface Reminder {
  id: string;
  day: string;
  title: string;
  body: string;
}
/** Rappels utiles : échéances des tâches qui me concernent et fins d'annulation gratuite (la veille). */
export function reminders(tasks: AnyTask[], items: Item[], trip: Pick<Trip, 'leave_on' | 'start_on'>, me: string, today: string): Reminder[] {
  const a = upcoming(tasks, trip)
    .filter(({ task }) => task.assignee === 'both' || task.assignee === me)
    .map(({ task, due }) => ({ id: task.id, day: due, title: task.title, body: 'À faire pour le voyage, si ce n’est pas déjà réglé.' }));
  const b = items
    .filter((i) => i.cancel_before && i.status !== 'idee')
    .map((i) => ({ id: `annulation-${i.id}`, day: addDays(dayOf(i.cancel_before!), -1), title: `Annulation gratuite : ${i.title}`, body: 'Dernier jour demain pour annuler sans frais.' }));
  return [...a, ...b].filter((r) => r.day >= today).sort((x, y) => x.day.localeCompare(y.day));
}
