import type { Expense, Item, Trip } from '@/data/tables';
import { debt } from '@/lib/money';

import { budgetSummary } from '../budget';
import { draftOf, readDraft } from '../form';
import { avecPaiement, depensesAuto, sansPayeur } from '../partage';

const ids = ['alice', 'bob'];
const trip = { usd_rate_micro: null, start_on: '2028-05-04' } as Trip;
const item = (p: object = {}) => ({ id: 'i', type: 'activite', title: 'Lagon', status: 'reserve', starts_at: '2028-05-05', price_minor: 10000, price_currency: 'XPF', price_basis: 'total', details: { payeur: 'alice', mode: 'x' }, ...p }) as unknown as Item;
const auto = (i: Item, e: Expense[] = []) => depensesAuto([i], e, [], trip, ids);

describe('qui paie', () => {
  it('un prix et un payeur suffisent à faire les comptes', () => {
    expect(debt(auto(item()), 'alice', 'bob')).toEqual({ from: 'bob', to: 'alice', cents: 4190 });
    expect(debt(auto(item({ price_basis: 'par_personne' })), 'alice', 'bob')!.cents).toBe(8380);
    expect(debt(auto(item({ details: { payeur: 'alice', pour: 'bob' } })), 'alice', 'bob')!.cents).toBe(8380);
    expect(debt(auto(item({ details: { payeur: 'alice', pour: 'alice' } })), 'alice', 'bob')).toBeNull();
  });
  it('ne compte ni une idée, ni « chacun sa part », ni un payeur inconnu', () => {
    expect(auto(item({ starts_at: null, status: 'idee' }))).toEqual([]);
    expect(auto(item({ details: { payeur: 'chacun' } }))).toEqual([]);
    expect(auto(item({ details: { payeur: 'zoe' } }))).toEqual([]);
    expect(auto(item({ price_minor: null, price_currency: null }))).toEqual([]);
  });
  it('un acompte déjà saisi est retiré, une dépense complète efface la ligne', () => {
    const e = { id: 'e', kind: 'depense', item_id: 'i', eur_cents: 3000, paid_by: 'bob', shares: [], spent_on: '2028-01-01', category: 'activites' } as unknown as Expense;
    expect(auto(item(), [e])[0]).toMatchObject({ eur_cents: 5380, currency: 'EUR', amount_minor: 5380 });
    expect(auto(item({ status: 'paye' }), [e])).toEqual([]);
    expect(auto(item(), [{ ...e, eur_cents: 8380 }])).toEqual([]);
  });
  it('le budget ne compte pas deux fois un élément payé', () => {
    const i = item({ status: 'paye' });
    expect(budgetSummary(trip, [i], auto(i), []).paye).toBe(8380);
    expect(budgetSummary(trip, [i], auto(i), []).prevu).toBe(8380);
  });
  it('signale les prix sans payeur, pas les idées', () => {
    expect(sansPayeur([item({ details: null }), item({ id: 'j' }), item({ id: 'k', details: null, starts_at: null, status: 'idee' })], [], ids).map((i) => i.id)).toEqual(['i']);
    expect(sansPayeur([item({ details: null })], [], ['alice'])).toEqual([]);
  });
  it('se range à côté des autres détails, et part avec le prix', () => {
    expect(avecPaiement({ mode: 'ferry', payeur: 'bob', pour: 'bob' }, { payeur: null, pour: 'deux' })).toEqual({ mode: 'ferry' });
    const i = item({ tz: null, end_tz: null });
    const d = draftOf(i);
    expect(d.paiement).toEqual({ payeur: 'alice', pour: 'deux' });
    expect(readDraft(d, [], i).values!.details).toEqual({ mode: 'x', payeur: 'alice' });
    expect(readDraft({ ...d, price: '' }, [], i).values!.details).toEqual({ mode: 'x' });
  });
});
