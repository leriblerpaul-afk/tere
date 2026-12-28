import type { Currency, Expense, PriceBasis, Share, SplitMode } from '@/data/tables';

/**
 * Argent en entiers : centimes pour l'euro et le dollar, francs entiers pour le franc pacifique.
 * Taux en micro-euros pour 1 unité. Parité fixe : 1 000 XPF = 8,38 €.
 */
export const XPF_RATE_MICRO = 8380;
export const EUR_RATE_MICRO = 1_000_000;
export const CURRENCIES: Currency[] = ['XPF', 'EUR', 'USD'];
const DECIMALS: Record<Currency, number> = { XPF: 0, EUR: 2, USD: 2 };
const NBSP = '\u00a0';

/** Arrondi au plus proche, moitié vers le haut (montants positifs), en BigInt pour rester exact. */
function mulDivRound(a: number, b: number, d: number): number {
  const n = BigInt(a) * BigInt(b);
  const div = BigInt(d);
  return Number((2n * n + div) / (2n * div));
}

export function rateFor(currency: Currency, usdRateMicro?: number | null): number | null {
  if (currency === 'XPF') return XPF_RATE_MICRO;
  if (currency === 'EUR') return EUR_RATE_MICRO;
  return usdRateMicro ?? null;
}

/** Montant dans sa plus petite unité → centimes d'euro. */
export function toEurCents(minor: number, currency: Currency, rateMicro: number): number {
  // centimes = minor / 10^déc × taux/1e6 × 100
  return mulDivRound(minor, rateMicro, 10 ** (DECIMALS[currency] + 4));
}

export function eurCentsToXpf(cents: number): number {
  return mulDivRound(cents, 10_000, XPF_RATE_MICRO);
}

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function formatMinor(minor: number, currency: Currency): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  if (currency === 'XPF') return `${sign}${group(abs)}${NBSP}XPF`;
  const units = Math.floor(abs / 100);
  const cents = abs % 100;
  const text = cents ? `${group(units)},${String(cents).padStart(2, '0')}` : group(units);
  return `${sign}${text}${NBSP}${currency === 'EUR' ? '€' : '$'}`;
}
export const eur = (cents: number) => formatMinor(cents, 'EUR');
/** Sans centimes, pour les totaux d'ensemble. */
export const eurRound = (cents: number) => `${cents < 0 ? '-' : ''}${group(Math.round(Math.abs(cents) / 100))}${NBSP}€`;

/** « 1 250,5 » → plus petite unité, ou null si illisible. */
export function parseAmount(text: string, currency: Currency): number | null {
  const clean = text.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!/^\d{1,9}(\.\d*)?$/.test(clean)) return null;
  const [i, d = ''] = clean.split('.');
  if (currency === 'XPF') return d.replace(/0/g, '') ? Math.round(Number(clean)) : Number(i);
  if (d.length > 2 && d.slice(2).replace(/0/g, '')) return null;
  return Number(i) * 100 + Number((d + '00').slice(0, 2));
}
/** Pour remplir un champ : « 84,2 » ou « 12000 ». */
export function toInput(minor: number, currency: Currency): string {
  if (currency === 'XPF') return String(minor);
  return minor % 100 ? (minor / 100).toFixed(2).replace('.', ',') : String(minor / 100);
}
/** Unité courante (format d'échange) ↔ plus petite unité. */
export const majorToMinor = (n: number, c: Currency) => Math.round(n * 10 ** DECIMALS[c] + 1e-7);
export const minorToMajor = (n: number, c: Currency) => n / 10 ** DECIMALS[c];

/**
 * Répartit un total selon des poids entiers : la somme est toujours exacte.
 * Les centimes restants vont aux plus grands restes, puis dans l'ordre des identifiants :
 * les deux téléphones trouvent donc le même résultat.
 */
export function allocate(total: number, weights: { user: string; poids: number }[]): Share[] {
  const sum = weights.reduce((s, w) => s + w.poids, 0);
  if (sum <= 0) throw new Error('Répartition vide');
  const rows = weights.map((w) => {
    const n = BigInt(total) * BigInt(w.poids);
    return { ...w, cents: Number(n / BigInt(sum)), rest: Number(n % BigInt(sum)) };
  });
  let left = total - rows.reduce((s, r) => s + r.cents, 0);
  for (const r of [...rows].sort((a, b) => b.rest - a.rest || a.user.localeCompare(b.user))) {
    if (left <= 0) break;
    r.cents++;
    left--;
  }
  return rows.map(({ user, cents, poids }) => ({ user, cents, poids }));
}

export function split(mode: SplitMode, eurCents: number, people: string[], weights: Record<string, number>): Share[] {
  const list = mode === 'moitie' ? people.map((user) => ({ user, poids: 1 })) : people.map((user) => ({ user, poids: weights[user] ?? 0 })).filter((w) => w.poids > 0);
  return allocate(eurCents, list);
}

/** Solde net de chacun, en centimes : positif = on lui doit de l'argent. */
export function balances(expenses: Expense[]): Record<string, number> {
  const net: Record<string, number> = {};
  for (const e of expenses) {
    net[e.paid_by] = (net[e.paid_by] ?? 0) + e.eur_cents;
    for (const s of e.shares) net[s.user] = (net[s.user] ?? 0) - s.cents;
  }
  return net;
}

/** Qui doit combien à qui, à deux. Null si tout est équilibré. */
export function debt(expenses: Expense[], me: string, partner: string | null): { from: string; to: string; cents: number } | null {
  if (!partner) return null;
  const mine = balances(expenses)[me] ?? 0;
  if (mine === 0) return null;
  return mine < 0 ? { from: me, to: partner, cents: -mine } : { from: partner, to: me, cents: mine };
}

/** Prix total d'un élément pour nous deux, en centimes d'euro. Null si le prix ou le taux manque. */
export function priceEurCents(
  p: { price_minor: number | null; price_currency: Currency | null; price_basis: PriceBasis | null },
  nights: number,
  usdRateMicro: number | null | undefined,
  travellers = 2,
): number | null {
  if (p.price_minor === null || !p.price_currency) return null;
  const rate = rateFor(p.price_currency, usdRateMicro);
  if (!rate) return null;
  const factor = p.price_basis === 'par_personne' ? travellers : p.price_basis === 'par_nuit' ? Math.max(1, nights) : 1;
  return toEurCents(p.price_minor * factor, p.price_currency, rate);
}
