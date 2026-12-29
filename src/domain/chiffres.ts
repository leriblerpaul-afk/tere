import type { TripFile } from '@/data/files';
import type { Expense, Item, Journal, Stage, Trip } from '@/data/tables';
import { dayOf, daysBetween, timeOf } from '@/lib/dates';
import { durationLabel, durationMinutes } from '@/lib/tz';

import { transportMode } from './items';
import { faitLe } from './reves';
import { byArrival } from './stages';
import { joursRacontes } from './souvenirs';
import { tripKm } from './timeline';

export interface Chiffre {
  id: string;
  valeur: string;
  nom: string;
}
export interface Chiffres {
  liste: Chiffre[];
  /** À part : jamais sur l'image partagée ni dans le livre. */
  depense: { titre: string; cents: number } | null;
}

/** Le voyage en chiffres, jusqu'à `jusque` compris. Ce qui n'est pas noté dans l'app n'est pas compté. */
export function chiffres(d: { trip: Pick<Trip, 'start_on' | 'end_on'>; stages: Stage[]; items: Item[]; reves: Item[]; expenses: Expense[]; journal: Journal[]; files: TripFile[] }, jusque: string): Chiffres {
  const stages = byArrival(d.stages).filter((s) => s.arrive_on <= jusque);
  const passes = d.items.filter((i) => i.starts_at && i.status !== 'idee' && dayOf(i.starts_at) <= jusque);
  const trajets = (mode: string) => passes.filter((i) => i.type === 'transport' && transportMode(i) === mode);
  const minutes = (l: Item[]) => l.reduce((t, i) => t + (timeOf(i.starts_at) && timeOf(i.ends_at) ? Math.max(0, durationMinutes(i.starts_at!, i.tz, i.ends_at!, i.end_tz)) : 0), 0);
  const vols = trajets('avion');
  const mer = trajets('ferry');
  const fin = jusque < d.trip.end_on ? jusque : d.trip.end_on;
  const mots = d.journal.filter((j) => j.day <= jusque).reduce((n, j) => n + (j.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0), 0);
  const jours = joursRacontes(d.journal, d.files).filter((j) => j.day <= jusque);
  const photos = d.files.filter((f) => f.kind === 'photo' && !f.credit).length;
  const reves = d.reves.filter(faitLe).length;
  const activites = passes.filter((i) => i.type === 'activite').length;
  const n = (id: string, v: number, un: string, des = `${un}s`): Chiffre | null => (v > 0 ? { id, valeur: v.toLocaleString('fr-FR'), nom: v > 1 ? des : un } : null);
  const avec = (c: Chiffre | null, min: number, ou: string): Chiffre | null => (c && min ? { ...c, nom: `${c.nom}, ${durationLabel(min)} ${ou}` } : c);
  const liste = [
    n('nuits', Math.max(0, daysBetween(d.trip.start_on, fin)), 'nuit sur place', 'nuits sur place'),
    n('iles', new Set(stages.map((s) => s.island)).size, 'île'),
    n('km', tripKm(stages), 'kilomètre entre vos étapes', 'kilomètres entre vos étapes'),
    avec(n('vols', vols.length, 'vol'), minutes(vols), 'dans les airs'),
    avec(n('mer', mer.length, 'traversée'), minutes(mer), 'en mer'),
    n('activites', activites, 'aventure'),
    n('photos', photos, 'photo'),
    n('jours', jours.length, 'journée racontée', 'journées racontées'),
    n('mots', mots, 'mot écrit', 'mots écrits'),
    reves ? { id: 'reves', valeur: `${reves}/${d.reves.length}`, nom: reves > 1 ? 'rêves réalisés' : 'rêve réalisé' } : null,
  ].filter((x) => x !== null);
  const top = d.expenses.filter((e) => e.kind === 'depense' && e.spent_on <= jusque).sort((a, b) => b.eur_cents - a.eur_cents || a.id.localeCompare(b.id))[0];
  return { liste, depense: top ? { titre: top.title, cents: top.eur_cents } : null };
}
