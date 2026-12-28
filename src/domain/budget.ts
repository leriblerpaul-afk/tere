import type { Expense, ExpenseCategory, Item, Stage, Trip } from '@/data/tables';
import { dayOf } from '@/lib/dates';
import { priceEurCents } from '@/lib/money';

import { isBooked, pricedNights, stageOfDay } from './items';

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  vols: 'Vols',
  hebergement: 'Hébergements',
  transport: 'Transports',
  activites: 'Activités',
  repas: 'Repas',
  courses: 'Courses',
  souvenirs: 'Souvenirs',
  autre: 'Autre',
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as ExpenseCategory[];

export function categoryOf(i: Pick<Item, 'type' | 'title' | 'details'>): ExpenseCategory {
  if (i.type === 'hebergement') return 'hebergement';
  if (i.type === 'transport') return /international|paris|los angeles|san francisco/i.test(`${i.title} ${i.details?.de ?? ''} ${i.details?.vers ?? ''}`) ? 'vols' : 'transport';
  if (i.type === 'activite') return 'activites';
  if (i.type === 'repas') return 'repas';
  return 'autre';
}

export interface BudgetLine {
  prevu: number;
  engage: number;
  paye: number;
}
export interface BudgetSummary extends BudgetLine {
  /** Réservé mais pas encore réglé. */
  reste: number;
  byCategory: Record<ExpenseCategory, BudgetLine>;
  byDay: { day: string; cents: number }[];
  byStage: { stageId: string | null; cents: number }[];
  /** Éléments sans prix exploitable (montant ou taux du dollar manquant). */
  sansPrix: number;
}

/**
 * Prévu, engagé, payé, sans jamais compter deux fois :
 * un élément lié à des dépenses vaut ses dépenses, plus ce qu'il reste à payer de son prix.
 * - prévu  = tout l'itinéraire daté + les dépenses libres ;
 * - engagé = ce qui est réservé ou payé + les dépenses déjà faites ;
 * - payé   = les dépenses + les éléments marqués payés sans dépense saisie.
 */
export function budgetSummary(trip: Pick<Trip, 'usd_rate_micro'>, items: Item[], expenses: Expense[], stages: Stage[]): BudgetSummary {
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, { prevu: 0, engage: 0, paye: 0 }])) as Record<ExpenseCategory, BudgetLine>;
  const add = (c: ExpenseCategory, l: BudgetLine) => {
    const t = byCategory[c] ?? byCategory.autre;
    t.prevu += l.prevu;
    t.engage += l.engage;
    t.paye += l.paye;
  };
  const spent = expenses.filter((e) => e.kind === 'depense');
  const linked = new Map<string, number>();
  const known = new Set(items.map((i) => i.id));
  for (const e of spent) if (e.item_id && known.has(e.item_id)) linked.set(e.item_id, (linked.get(e.item_id) ?? 0) + e.eur_cents);

  let sansPrix = 0;
  let reste = 0;
  for (const i of items) {
    const paid = linked.get(i.id) ?? 0;
    if (!i.starts_at && !isBooked(i) && !paid) continue; // simple idée
    const price = priceEurCents(i, pricedNights(i, stages), trip.usd_rate_micro);
    if (price === null && i.type !== 'note' && !paid) sansPrix++;
    if (i.status === 'paye') {
      const v = paid || (price ?? 0);
      add(categoryOf(i), { prevu: v, engage: v, paye: v });
      continue;
    }
    const total = Math.max(price ?? 0, paid);
    if (i.status === 'reserve') reste += total - paid;
    add(categoryOf(i), { prevu: total, engage: i.status === 'reserve' ? total : paid, paye: paid });
  }
  for (const e of spent) if (!e.item_id || !known.has(e.item_id)) add(e.category, { prevu: e.eur_cents, engage: e.eur_cents, paye: e.eur_cents });

  const days = new Map<string, number>();
  const islands = new Map<string | null, number>();
  for (const e of spent) {
    const day = dayOf(e.spent_on);
    days.set(day, (days.get(day) ?? 0) + e.eur_cents);
    const s = e.stage_id ?? items.find((i) => i.id === e.item_id)?.stage_id ?? stageOfDay(stages, day)?.id ?? null;
    islands.set(s, (islands.get(s) ?? 0) + e.eur_cents);
  }
  const sum = (k: keyof BudgetLine) => CATEGORIES.reduce((t, c) => t + byCategory[c][k], 0);
  return {
    prevu: sum('prevu'),
    engage: sum('engage'),
    paye: sum('paye'),
    reste,
    byCategory,
    byDay: [...days].map(([day, cents]) => ({ day, cents })).sort((a, b) => a.day.localeCompare(b.day)),
    byStage: [...islands].map(([stageId, cents]) => ({ stageId, cents })).sort((a, b) => b.cents - a.cents),
    sansPrix,
  };
}

/** Prochains paiements : éléments réservés pas encore réglés, par date. */
export function upcomingPayments(trip: Pick<Trip, 'usd_rate_micro'>, items: Item[], expenses: Expense[], stages: Stage[]): { item: Item; cents: number }[] {
  return items
    .filter((i) => i.status === 'reserve')
    .map((item) => {
      const price = priceEurCents(item, pricedNights(item, stages), trip.usd_rate_micro) ?? 0;
      const paid = expenses.filter((e) => e.kind === 'depense' && e.item_id === item.id).reduce((s, e) => s + e.eur_cents, 0);
      return { item, cents: Math.max(0, price - paid) };
    })
    .filter((x) => x.cents > 0)
    .sort((a, b) => (a.item.starts_at ?? '9').localeCompare(b.item.starts_at ?? '9'));
}
