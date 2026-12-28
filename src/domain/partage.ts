import type { Expense, Item, Share, Stage, Trip } from '@/data/tables';
import { EUR_RATE_MICRO, priceEurCents, rateFor, split } from '@/lib/money';

import { categoryOf } from './budget';
import { detail, isBooked, pricedNights } from './items';

/** Chacun règle sa part de son côté : personne ne doit rien à personne. */
export const CHACUN = 'chacun';
export const DEUX = 'deux';

export interface Paiement {
  /** Qui paie ou va payer : une personne, « chacun », ou null si on ne l'a pas dit. */
  payeur: string | null;
  /** Pour qui : « deux » (moitié-moitié) ou une seule personne. */
  pour: string;
}
export const paiementOf = (i: Pick<Item, 'details'>): Paiement => ({ payeur: detail(i, 'payeur') || null, pour: detail(i, 'pour') || DEUX });

/** Range qui paie dans les détails de l'élément, sans toucher au reste. */
export function avecPaiement(details: Item['details'], p: Paiement): Item['details'] {
  const { payeur: _p, pour: _q, ...rest } = details ?? {};
  const out = { ...rest, ...(p.payeur ? { payeur: p.payeur } : {}), ...(p.payeur && p.payeur !== CHACUN && p.pour !== DEUX ? { pour: p.pour } : {}) };
  return Object.keys(out).length ? out : null;
}

const PREFIXE = 'auto:';
/** Ligne calculée depuis un prix de l'itinéraire : rien n'est enregistré, elle suit l'élément. */
export const estAuto = (e: Pick<Expense, 'id'>) => e.id.startsWith(PREFIXE);

const compte = (i: Item) => i.type !== 'note' && (!!i.starts_at || isBooked(i));
const dejaPaye = (id: string, expenses: Expense[]) => expenses.filter((e) => e.kind === 'depense' && e.item_id === id).reduce((t, e) => t + e.eur_cents, 0);

/**
 * Les prix de l'itinéraire dont on connaît le payeur, sous forme de dépenses. Une dépense déjà saisie
 * pour l'élément est retirée : seul le reste compte, et plus rien une fois l'élément payé.
 */
export function depensesAuto(items: Item[], expenses: Expense[], stages: Stage[], trip: Pick<Trip, 'usd_rate_micro' | 'start_on'>, ids: string[]): Expense[] {
  const out: Expense[] = [];
  for (const i of items) {
    const { payeur, pour } = paiementOf(i);
    if (!compte(i) || !payeur || !ids.includes(payeur)) continue;
    const nights = pricedNights(i, stages);
    const price = priceEurCents(i, nights, trip.usd_rate_micro);
    if (!price || !i.price_currency || i.price_minor === null) continue;
    const paid = dejaPaye(i.id, expenses);
    const cents = paid && i.status === 'paye' ? 0 : price - paid;
    if (cents <= 0) continue;
    const shares: Share[] = ids.includes(pour) ? [{ user: pour, cents }] : split('moitie', cents, ids, {});
    const factor = i.price_basis === 'par_personne' ? 2 : i.price_basis === 'par_nuit' ? Math.max(1, nights) : 1;
    out.push({
      id: PREFIXE + i.id,
      couple_id: i.couple_id,
      trip_id: i.trip_id,
      kind: 'depense',
      title: i.title,
      category: categoryOf(i),
      spent_on: (i.starts_at ?? trip.start_on).slice(0, 10),
      ...(paid ? { amount_minor: cents, currency: 'EUR', rate_micro: EUR_RATE_MICRO } : { amount_minor: i.price_minor * factor, currency: i.price_currency, rate_micro: rateFor(i.price_currency, trip.usd_rate_micro)! }),
      eur_cents: cents,
      paid_by: payeur,
      split_mode: shares.length > 1 ? 'moitie' : 'seul',
      shares,
      item_id: i.id,
      stage_id: i.stage_id,
      notes: null,
      created_at: null,
    } as unknown as Expense);
  }
  return out;
}

/** Éléments datés ou réservés, avec un prix, dont on ne sait pas encore qui paie. */
export function sansPayeur(items: Item[], expenses: Expense[], ids: string[]): Item[] {
  if (ids.length < 2) return [];
  return items
    .filter((i) => {
      const { payeur } = paiementOf(i);
      return compte(i) && !!i.price_minor && payeur !== CHACUN && !(payeur && ids.includes(payeur)) && !dejaPaye(i.id, expenses);
    })
    .sort((a, b) => (a.starts_at ?? '9').localeCompare(b.starts_at ?? '9'));
}
