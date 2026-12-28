import type { Expense } from '@/data/tables';

import { allocate, balances, debt, eurCentsToXpf, formatMinor, parseAmount, priceEurCents, split, toEurCents } from '../money';

const A = 'a-alice';
const B = 'b-bob';

describe('conversions', () => {
  it('parité fixe du franc pacifique', () => {
    expect(toEurCents(1000, 'XPF', 8380)).toBe(838);
    expect(toEurCents(12000, 'XPF', 8380)).toBe(10056);
    expect(toEurCents(1, 'XPF', 8380)).toBe(1); // 0,838 centime
    expect(eurCentsToXpf(100)).toBe(119);
    expect(eurCentsToXpf(100_000)).toBe(119_332);
  });
  it('euro inchangé, dollar au taux choisi', () => {
    expect(toEurCents(8420, 'EUR', 1_000_000)).toBe(8420);
    expect(toEurCents(4062, 'USD', 920_000)).toBe(3737);
  });
  it('lit et écrit les montants à la française', () => {
    expect(parseAmount('1 250,5', 'EUR')).toBe(125050);
    expect(parseAmount('12 000', 'XPF')).toBe(12000);
    expect(parseAmount('12,345', 'EUR')).toBeNull();
    expect(parseAmount('abc', 'EUR')).toBeNull();
    expect(parseAmount('', 'EUR')).toBeNull();
    expect(formatMinor(123456, 'EUR')).toBe('1\u00a0234,56\u00a0€');
    expect(formatMinor(12000, 'XPF')).toBe('12\u00a0000\u00a0XPF');
  });
});

describe('répartition', () => {
  it('la somme des parts est toujours le total, pour des milliers de cas', () => {
    for (let total = 0; total < 700; total++) {
      for (const [x, y] of [[1, 1], [2, 1], [1, 3], [7, 5], [100, 1], [1, 0]]) {
        const s = allocate(total, [{ user: A, poids: x }, { user: B, poids: y }]);
        expect(s.reduce((t, p) => t + p.cents, 0)).toBe(total);
        expect(s.every((p) => p.cents >= 0)).toBe(true);
      }
    }
  });
  it('donne le même arrondi dans les deux sens (les deux téléphones)', () => {
    const one = split('moitie', 10057, [A, B], {});
    const two = split('moitie', 10057, [B, A], {});
    expect(Object.fromEntries(one.map((s) => [s.user, s.cents]))).toEqual(Object.fromEntries(two.map((s) => [s.user, s.cents])));
    expect(one).toEqual([{ user: A, cents: 5029, poids: 1 }, { user: B, cents: 5028, poids: 1 }]);
  });
  it('pour une seule personne', () => {
    expect(split('seul', 999, [A, B], { [B]: 1 })).toEqual([{ user: B, cents: 999, poids: 1 }]);
  });
});

const exp = (paid_by: string, eur_cents: number, shares: Expense['shares']) => ({ paid_by, eur_cents, shares }) as Expense;

describe('équilibre', () => {
  it('dit qui doit combien, puis zéro après remboursement', () => {
    const list = [exp(A, 10000, split('moitie', 10000, [A, B], {})), exp(B, 3000, split('moitie', 3000, [A, B], {}))];
    expect(debt(list, A, B)).toEqual({ from: B, to: A, cents: 3500 });
    expect(debt(list, B, A)).toEqual({ from: B, to: A, cents: 3500 });
    const refund = exp(B, 3500, [{ user: A, cents: 3500 }]);
    expect(debt([...list, refund], A, B)).toBeNull();
  });
  it('la somme des soldes est nulle', () => {
    const list = [exp(A, 101, split('moitie', 101, [A, B], {})), exp(B, 77, split('parts', 77, [A, B], { [A]: 2, [B]: 1 }))];
    expect(Object.values(balances(list)).reduce((a, b) => a + b, 0)).toBe(0);
  });
});

it('prix par personne et par nuit', () => {
  const p = { price_minor: 15000, price_currency: 'XPF' as const, price_basis: 'par_nuit' as const };
  expect(priceEurCents(p, 4, null)).toBe(50280);
  expect(priceEurCents({ ...p, price_basis: 'par_personne' }, 4, null)).toBe(25140);
  expect(priceEurCents({ ...p, price_currency: 'USD' }, 1, null)).toBeNull();
});
