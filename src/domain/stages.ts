import type { Item, Stage } from '@/data/tables';
import { addDays, daysBetween, shiftLocal } from '@/lib/dates';

/** Une étape est fixée dès qu'un de ses éléments est réservé ou payé. */
export function lockedStageIds(items: Pick<Item, 'stage_id' | 'status' | 'starts_at'>[]): Set<string> {
  return new Set(items.filter((i) => i.stage_id && i.starts_at && (i.status === 'reserve' || i.status === 'paye')).map((i) => i.stage_id!));
}

export type StageDates = Pick<Stage, 'id' | 'name' | 'arrive_on' | 'depart_on'>;
export const nightsOf = (s: Pick<Stage, 'arrive_on' | 'depart_on'>) => daysBetween(s.arrive_on, s.depart_on);

export const byArrival = <T extends Pick<Stage, 'arrive_on' | 'depart_on' | 'id'>>(list: T[]): T[] =>
  [...list].sort((a, b) => a.arrive_on.localeCompare(b.arrive_on) || a.depart_on.localeCompare(b.depart_on) || a.id.localeCompare(b.id));

export interface Reflow {
  /** Nouvelles dates, dans l'ordre demandé. */
  stages: (StageDates & { moved: number })[];
  /** Étapes réservées qui empêchent l'ordre demandé : rien n'est déplacé pour elles. */
  conflicts: { locked: StageDates; other: StageDates; nights: number }[];
}

/**
 * Recalcule les dates à la suite, dans l'ordre donné, à partir de `start`.
 * Une étape réservée garde ses dates : les autres s'écoulent autour, et un chevauchement est signalé.
 */
export function reflow(ordered: StageDates[], locked: Set<string>, start: string): Reflow {
  const out: Reflow = { stages: [], conflicts: [] };
  let cursor = start;
  let previous: StageDates | null = null;
  for (const s of ordered) {
    const nights = nightsOf(s);
    if (locked.has(s.id)) {
      const over = daysBetween(s.arrive_on, cursor);
      if (over > 0 && previous) out.conflicts.push({ locked: s, other: previous, nights: over });
      out.stages.push({ ...s, moved: 0 });
      cursor = s.depart_on;
      previous = s;
      continue;
    }
    const next: StageDates = { ...s, arrive_on: cursor, depart_on: addDays(cursor, nights) };
    out.stages.push({ ...next, moved: daysBetween(s.arrive_on, cursor) });
    cursor = next.depart_on;
    previous = next;
  }
  return out;
}

/** Dates de la prochaine étape à ajouter : à la suite de la dernière. */
export function nextStageDates(stages: StageDates[], tripStart: string, nights: number): { arrive_on: string; depart_on: string } {
  const last = stages.reduce<string>((m, s) => (s.depart_on > m ? s.depart_on : m), tripStart);
  return { arrive_on: last, depart_on: addDays(last, nights) };
}

/** Éléments à décaler avec leur étape (jamais ce qui est réservé). */
export function shiftedItems(items: Item[], stageId: string, days: number): Pick<Item, 'id' | 'starts_at' | 'ends_at'>[] {
  if (days === 0) return [];
  return items
    .filter((i) => i.stage_id === stageId && i.starts_at && i.status !== 'reserve' && i.status !== 'paye')
    .map((i) => ({ id: i.id, starts_at: shiftLocal(i.starts_at!, days), ends_at: i.ends_at ? shiftLocal(i.ends_at, days) : null }));
}

/**
 * Change le nombre de nuits d'une étape : les suivantes se décalent d'autant, jusqu'à la première
 * étape réservée, qui ne bouge jamais. `conflict` : étape réservée que l'on vient chevaucher.
 */
export function resize(stages: StageDates[], id: string, nights: number, locked: Set<string>): { stages: StageDates[]; conflict: StageDates | null } {
  const list = byArrival(stages);
  const at = list.findIndex((s) => s.id === id);
  if (at < 0) return { stages: [], conflict: null };
  const delta = nights - nightsOf(list[at]);
  const changed: StageDates[] = [{ ...list[at], depart_on: addDays(list[at].arrive_on, nights) }];
  for (const s of list.slice(at + 1)) {
    if (locked.has(s.id)) return { stages: changed, conflict: changed[changed.length - 1].depart_on > s.arrive_on ? s : null };
    changed.push({ ...s, arrive_on: addDays(s.arrive_on, delta), depart_on: addDays(s.depart_on, delta) });
  }
  return { stages: changed, conflict: null };
}
