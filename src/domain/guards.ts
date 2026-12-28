import { ile } from '@/content/iles';
import type { Item, Stage, Trip } from '@/data/tables';
import { addDays, dayOf, daysBetween, daysFrom, hour, minutesOf, rangeLabel, shortDate, timeOf } from '@/lib/dates';
import { sunTimes } from '@/lib/geo';
import { durationMinutes, offsetAt, toUtcMinutes } from '@/lib/tz';

import { isBooked, stageOfDay, stageOfItem, transportMode } from './items';
import { byArrival } from './stages';

export type GuardKind = 'nuits' | 'chevauchement' | 'transport' | 'plongee' | 'retour' | 'soleil' | 'annulation' | 'etapes';

export const GUARDS: { kind: GuardKind; label: string }[] = [
  { kind: 'nuits', label: 'Nuit sans hébergement, ou en double' },
  { kind: 'chevauchement', label: 'Deux éléments en même temps' },
  { kind: 'etapes', label: 'Étapes qui se chevauchent' },
  { kind: 'transport', label: 'Trajet manquant entre deux îles' },
  { kind: 'plongee', label: 'Plongée trop près d’un vol' },
  { kind: 'retour', label: 'Dernière nuit loin de Tahiti' },
  { kind: 'soleil', label: 'Activité après le coucher du soleil' },
  { kind: 'annulation', label: 'Annulation gratuite bientôt finie' },
];

export interface Alert {
  id: string;
  kind: GuardKind;
  text: string;
  day?: string;
  itemId?: string;
  stageId?: string;
}

const isDive = (i: Item) => i.type === 'activite' && /plong|diving|\bdive\b/i.test(`${i.title} ${i.details?.genre ?? ''}`) && !/snorkel|palmes, masque|\bpmt\b/i.test(i.title);
const isFlight = (i: Item) => i.type === 'transport' && transportMode(i) === 'avion';

/** Regroupe des jours consécutifs : [« 4 », « 5 », « 8 »] → [[4, 5], [8, 8]]. */
function runs(days: string[]): [string, string][] {
  const out: [string, string][] = [];
  for (const d of days) {
    const last = out[out.length - 1];
    if (last && daysBetween(last[1], d) === 1) last[1] = d;
    else out.push([d, d]);
  }
  return out;
}

export function checkTrip(trip: Trip, allStages: Stage[], items: Item[], today: string): Alert[] {
  const off = new Set(trip.guards_off ?? []);
  const stages = byArrival(allStages);
  const dated = items.filter((i) => i.starts_at && i.status !== 'idee');
  const out: Alert[] = [];
  const add = (a: Alert) => {
    if (!off.has(a.kind)) out.push(a);
  };

  // Étapes qui se chevauchent
  for (let k = 1; k < stages.length; k++) {
    const [a, b] = [stages[k - 1], stages[k]];
    if (b.arrive_on < a.depart_on) add({ id: `etapes:${a.id}:${b.id}`, kind: 'etapes', stageId: b.id, text: `${a.name} et ${b.name} se chevauchent de ${daysBetween(b.arrive_on, a.depart_on)} nuit(s).` });
  }

  // Nuits : seulement dans les étapes prévues (un voyage encore vide ne crie pas)
  const missing: string[] = [];
  const nights = new Map<string, Item[]>();
  for (const i of dated) {
    if (i.type !== 'hebergement') continue;
    const from = dayOf(i.starts_at!);
    const to = i.ends_at ? dayOf(i.ends_at) : addDays(from, 1);
    for (const d of daysFrom(from, addDays(to, -1))) nights.set(d, [...(nights.get(d) ?? []), i]);
  }
  for (const s of stages) for (const d of daysFrom(s.arrive_on, addDays(s.depart_on, -1))) if (!nights.has(d) && !missing.includes(d) && !nightInTransit(dated, d)) missing.push(d);
  for (const [a, b] of runs(missing.sort())) add({ id: `nuits:${a}`, kind: 'nuits', day: a, stageId: stageOfDay(stages, a)?.id, text: a === b ? `Pas d’hébergement la nuit du ${shortDate(a)}.` : `Pas d’hébergement du ${rangeLabel(a, addDays(b, 1))}.` });
  const doubled = new Set<string>();
  for (const [d, list] of [...nights].sort()) {
    if (list.length < 2) continue;
    const key = list.map((i) => i.id).sort().join('+');
    if (doubled.has(key)) continue;
    doubled.add(key);
    add({ id: `nuits:double:${key}`, kind: 'nuits', day: d, itemId: list[1].id, text: `Deux hébergements la nuit du ${shortDate(d)} : ${list[0].title} et ${list[1].title}.` });
  }

  // Chevauchements d'horaires
  const timed = dated
    .filter((i) => i.type !== 'hebergement' && i.type !== 'note' && timeOf(i.starts_at) && timeOf(i.ends_at))
    .map((i) => ({ i, from: toUtcMinutes(i.starts_at!, i.tz), to: toUtcMinutes(i.ends_at!, i.end_tz ?? i.tz) }))
    .sort((a, b) => a.from - b.from);
  for (let a = 0; a < timed.length; a++) {
    for (let b = a + 1; b < timed.length && timed[b].from < timed[a].to; b++) {
      add({ id: `chevauchement:${timed[a].i.id}:${timed[b].i.id}`, kind: 'chevauchement', day: dayOf(timed[b].i.starts_at!), itemId: timed[b].i.id, text: `${timed[a].i.title} et ${timed[b].i.title} tombent en même temps le ${shortDate(timed[b].i.starts_at!)}.` });
    }
  }

  // Trajet entre deux îles différentes
  for (let k = 1; k < stages.length; k++) {
    const [a, b] = [stages[k - 1], stages[k]];
    if (a.island === b.island) continue;
    const found = dated.some((i) => i.type === 'transport' && ['avion', 'ferry', 'navette', 'autre'].includes(transportMode(i)) && dayOf(i.starts_at!) >= addDays(a.depart_on, -1) && dayOf(i.starts_at!) <= addDays(b.arrive_on, 1));
    if (!found) add({ id: `transport:${a.id}:${b.id}`, kind: 'transport', day: b.arrive_on, stageId: b.id, text: `Pas encore de trajet entre ${a.name} et ${b.name}.` });
  }

  // Plongée puis vol dans les 24 h
  for (const dive of dated.filter(isDive)) {
    const last = dive.ends_at ?? dive.starts_at!;
    const known = !!timeOf(last);
    const end = known ? toUtcMinutes(last, dive.tz) : toUtcMinutes(`${dayOf(last)}T12:00`, dive.tz);
    for (const fly of dated.filter(isFlight)) {
      const gap = toUtcMinutes(timeOf(fly.starts_at) ? fly.starts_at! : `${dayOf(fly.starts_at!)}T12:00`, fly.tz) - end;
      if (gap > -60 && gap < 24 * 60) add({ id: `plongee:${dive.id}:${fly.id}`, kind: 'plongee', day: dayOf(dive.starts_at!), itemId: dive.id, text: `${dive.title} finit moins de 24 h avant un vol. Demande la règle exacte au centre de plongée.` });
    }
  }

  // Dernière nuit à Tahiti
  if (stages.length) {
    const night = addDays(trip.end_on, -1);
    const s = stages.find((x) => x.arrive_on <= night && night < x.depart_on);
    if (s && s.island !== 'tahiti') add({ id: 'retour', kind: 'retour', day: night, stageId: s.id, text: `La nuit avant le vol retour est à ${s.name}. Dormir à Tahiti évite de rater l’avion si une liaison prend du retard.` });
  }

  // Activité longue finissant après le coucher
  for (const i of dated) {
    if (i.type !== 'activite' || !timeOf(i.starts_at) || !timeOf(i.ends_at) || /nuit|soir|coucher|dîner|étoile|spectacle/i.test(i.title)) continue;
    if (durationMinutes(i.starts_at!, i.tz, i.ends_at!, i.end_tz) < 120) continue;
    const s = stageOfItem(i, stages);
    const place = ile(s?.island ?? 'tahiti');
    const sun = sunTimes(dayOf(i.ends_at!), i.lat !== null && i.lng !== null ? { lat: i.lat, lng: i.lng } : place, offsetAt(i.tz ?? place.tz, toUtcMinutes(i.ends_at!, i.tz ?? place.tz)));
    if (minutesOf(timeOf(i.ends_at)!) > sun.coucher || dayOf(i.ends_at!) > dayOf(i.starts_at!)) add({ id: `soleil:${i.id}`, kind: 'soleil', day: dayOf(i.starts_at!), itemId: i.id, text: `${i.title} finit à ${hour(timeOf(i.ends_at))}, après le coucher du soleil.` });
  }

  // Annulation gratuite : dans les 7 jours
  for (const i of items) {
    if (!i.cancel_before || !isBooked(i)) continue;
    const left = daysBetween(today, i.cancel_before);
    if (left >= 0 && left <= 7) add({ id: `annulation:${i.id}`, kind: 'annulation', itemId: i.id, text: left === 0 ? `Dernier jour pour annuler ${i.title} gratuitement.` : `${i.title} : annulation gratuite jusqu’au ${shortDate(i.cancel_before)}.` });
  }
  return out;
}

/** Nuit passée dans un transport (vol de nuit, ferry de nuit). */
function nightInTransit(items: Item[], day: string): boolean {
  return items.some((i) => i.type === 'transport' && i.ends_at && dayOf(i.starts_at!) <= day && dayOf(i.ends_at) > day);
}
