import type { Expense, Item, Trip } from '@/data/tables';
import { balances, debt } from '@/lib/money';

import { budgetSummary } from '../budget';
import { draftOfExpense, expenseDraft, expensesCsv, parseRate, readExpense } from '../expense';

const ids = ['alice', 'bob'];
const make = (patch: object, usd: number | null = null) => readExpense(expenseDraft('alice', ids, '2028-05-05', patch), ids, usd, []);

describe('dépense', () => {
  it('garde le montant d’origine, le taux, et des parts au total exact', () => {
    const { values } = make({ amount: '2 500' });
    expect(values).toMatchObject({ amount_minor: 2500, currency: 'XPF', rate_micro: 8380, eur_cents: 2095, shares: [{ user: 'alice', cents: 1048 }, { user: 'bob', cents: 1047 }] });
  });
  it('parts inégales et montants exacts', () => {
    expect(make({ amount: '100', currency: 'EUR', mode: 'parts', parts: { alice: 1, bob: 2 } }).shares.map((s) => s.cents)).toEqual([3333, 6667]);
    expect(make({ amount: '10000', mode: 'montants', exact: { alice: '4000', bob: '6000' } }).shares.map((s) => s.cents)).toEqual([3352, 5028]);
    expect(make({ amount: '10000', mode: 'montants', exact: { alice: '4000', bob: '5000' } }).errors.split).toMatch(/manque/);
  });
  it('refuse le dollar sans taux, sans en inventer un', () => {
    expect(make({ amount: '10', currency: 'USD' }).errors.rate).toBeTruthy();
    expect(make({ amount: '10', currency: 'USD' }, parseRate('0,92')).values!.eur_cents).toBe(920);
    expect(parseRate('abc')).toBeNull();
  });
  it('modifier une vieille dépense garde son taux', () => {
    const old = { ...make({ amount: '10', currency: 'USD' }, 900_000).values, id: 'x' } as Expense;
    const again = readExpense(draftOfExpense(old, 'alice', ids), ids, 950_000, [], old).values!;
    expect(again.eur_cents).toBe(900);
    expect(again.shares).toEqual(old.shares);
  });
  it('le brouillon d’une dépense redonne la même dépense, pour chaque répartition', () => {
    for (const patch of [{ mode: 'moitie' }, { mode: 'parts', parts: { alice: 1, bob: 3 } }, { mode: 'montants', exact: { alice: '333', bob: '668' } }, { mode: 'seul', solo: 'bob' }]) {
      const v = make({ amount: '1001', ...patch }).values as Expense;
      expect(readExpense(draftOfExpense(v, 'alice', ids), ids, null, [], v).values!.shares).toEqual(v.shares);
    }
  });
  it('rembourser le solde ramène à l’équilibre', () => {
    const a = make({ amount: '84,21', currency: 'EUR' }).values as Expense;
    const d = debt([a], 'alice', 'bob')!;
    expect(d).toEqual({ from: 'bob', to: 'alice', cents: 4210 });
    const back = make({ kind: 'remboursement', amount: '42,10', currency: 'EUR', paidBy: 'bob', solo: 'alice' }).values as Expense;
    expect(debt([a, back], 'alice', 'bob')).toBeNull();
    expect(Object.values(balances([a, back]))).toEqual([0, 0]);
  });
  it('un élément payé et sa dépense ne comptent qu’une fois', () => {
    const item = { id: 'i', type: 'activite', title: 'Lagon', status: 'paye', starts_at: '2028-05-05', price_minor: 10000, price_currency: 'XPF', price_basis: 'total' } as unknown as Item;
    const e = { ...make({ amount: '10000' }).values, item_id: 'i', kind: 'depense' } as Expense;
    const trip = { usd_rate_micro: null } as Trip;
    expect(budgetSummary(trip, [item], [], []).paye).toBe(8380);
    expect(budgetSummary(trip, [item], [e], []).paye).toBe(8380);
  });
  it('exporte un tableau lisible et sans formule cachée', () => {
    const csv = expensesCsv([{ ...make({ amount: '2500', title: '=1+1; "piège"' }).values, created_at: '' } as Expense], [], ids, (x) => x);
    expect(csv).toContain(`"'=1+1; ""piège"""`);
    expect(csv).toContain(';2500;XPF;20,95;alice;10,48;10,47;');
  });
});
