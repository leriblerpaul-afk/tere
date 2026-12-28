import type { Currency, Expense, ExpenseCategory, Item, Share, SplitMode, Stage } from '@/data/tables';
import { allocate, EUR_RATE_MICRO, minorToMajor, parseAmount, rateFor, split, toEurCents, toInput } from '@/lib/money';

import { CATEGORY_LABEL } from './budget';
import { stageOfDay } from './items';

export interface ExpenseDraft {
  kind: 'depense' | 'remboursement';
  title: string;
  amount: string;
  currency: Currency;
  category: ExpenseCategory;
  day: string | null;
  paidBy: string;
  mode: SplitMode;
  /** Nombre de parts par personne. */
  parts: Record<string, number>;
  /** Montants exacts, dans la monnaie de la dépense. */
  exact: Record<string, string>;
  /** Personne concernée quand la dépense est pour une seule (ou remboursée). */
  solo: string;
  itemId: string | null;
  notes: string;
}

export type ExpenseErrors = Partial<Record<'amount' | 'split' | 'rate' | 'title', string>>;

export function expenseDraft(me: string, ids: string[], day: string, patch: Partial<ExpenseDraft> = {}): ExpenseDraft {
  return {
    kind: 'depense', title: '', amount: '', currency: 'XPF', category: 'repas', day, paidBy: me, mode: ids.length > 1 ? 'moitie' : 'seul',
    parts: Object.fromEntries(ids.map((i) => [i, 1])), exact: {}, solo: ids.find((i) => i !== me) ?? me, itemId: null, notes: '', ...patch,
  };
}

export function draftOfExpense(e: Expense, me: string, ids: string[]): ExpenseDraft {
  const d = expenseDraft(me, ids, e.spent_on);
  const weights = Object.fromEntries(e.shares.map((s) => [s.user, s.poids ?? 0]));
  return {
    ...d,
    kind: e.kind,
    title: e.title,
    amount: toInput(e.amount_minor, e.currency),
    currency: e.currency,
    category: e.category,
    paidBy: e.paid_by,
    mode: e.split_mode,
    parts: e.split_mode === 'parts' ? { ...Object.fromEntries(ids.map((i) => [i, 0])), ...weights } : d.parts,
    exact: e.split_mode === 'montants' ? Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, toInput(v, e.currency)])) : {},
    solo: e.shares.length === 1 ? e.shares[0].user : d.solo,
    itemId: e.item_id,
    notes: e.notes ?? '',
  };
}

/**
 * Vérifie et calcule la dépense complète, parts comprises. Le taux du jour de la saisie est gardé :
 * modifier le libellé d'une vieille dépense ne change pas son montant en euros.
 */
export function readExpense(d: ExpenseDraft, ids: string[], usdRateMicro: number | null, stages: Stage[], existing?: Expense | null): { errors: ExpenseErrors; values: Partial<Expense> | null; shares: Share[] } {
  const errors: ExpenseErrors = {};
  const minor = parseAmount(d.amount, d.currency);
  if (!minor) errors.amount = 'Indique un montant, par exemple 2500 ou 84,20.';
  const rate = existing && existing.currency === d.currency ? existing.rate_micro : rateFor(d.currency, usdRateMicro);
  if (!rate) errors.rate = 'Indique le taux du dollar.';
  let shares: Share[] = [];
  let eur = 0;
  if (minor && rate) {
    eur = toEurCents(minor, d.currency, rate);
    if (d.kind === 'remboursement' || d.mode === 'seul') shares = [{ user: d.solo, cents: eur }];
    else if (d.mode === 'montants') {
      const list = ids.map((user) => ({ user, poids: d.exact[user]?.trim() ? parseAmount(d.exact[user], d.currency) : 0 }));
      const sum = list.reduce((t, x) => t + (x.poids ?? NaN), 0);
      if (Number.isNaN(sum)) errors.split = 'Un des montants est illisible.';
      else if (sum !== minor) errors.split = sum < minor ? 'Il manque quelque chose : les montants ne font pas le total.' : 'Les montants dépassent le total.';
      else shares = allocate(eur, list.filter((x) => x.poids).map((x) => ({ user: x.user, poids: x.poids! })));
    } else if (d.mode === 'parts' && !ids.some((i) => d.parts[i] > 0)) errors.split = 'Il faut au moins une part.';
    else shares = split(d.mode, eur, ids, d.parts);
  }
  if (Object.keys(errors).length) return { errors, values: null, shares };
  const repay = d.kind === 'remboursement';
  return {
    errors,
    shares,
    values: {
      kind: d.kind,
      title: (d.title.trim() || (repay ? 'Remboursement' : CATEGORY_LABEL[d.category])).slice(0, 200),
      category: repay ? 'autre' : d.category,
      spent_on: d.day!,
      amount_minor: minor!,
      currency: d.currency,
      rate_micro: rate!,
      eur_cents: eur,
      paid_by: d.paidBy,
      split_mode: repay ? 'seul' : d.mode,
      shares,
      item_id: repay ? null : d.itemId,
      stage_id: repay ? null : (stageOfDay(stages, d.day!)?.id ?? null),
      notes: d.notes.trim() || null,
    },
  };
}

/** « 0,92 » → 920 000 micro-euros pour 1 dollar. */
export function parseRate(text: string): number | null {
  const n = Number(text.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0.2 && n <= 5 ? Math.round(n * EUR_RATE_MICRO) : null;
}
export const rateText = (micro: number | null) => (micro ? String(micro / EUR_RATE_MICRO).replace('.', ',') : '');

const cell = (v: string | number) => {
  // Une cellule qui commence par = + - @ serait lue comme une formule par un tableur.
  const s = typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dec = (n: number) => n.toFixed(2).replace('.', ',');

/** Tableau pour Excel, LibreOffice ou Google Sheets (séparateur « ; », accents compris). */
export function expensesCsv(expenses: Expense[], items: Item[], ids: string[], name: (id: string) => string): string {
  const head = ['Date', 'Type', 'Titre', 'Catégorie', 'Montant', 'Monnaie', 'Montant en euros', 'Payé par', ...ids.map((i) => `Part de ${name(i)} en euros`), 'Lié à', 'Notes'];
  const rows = [...expenses]
    .sort((a, b) => a.spent_on.localeCompare(b.spent_on) || (a.created_at ?? '').localeCompare(b.created_at ?? ''))
    .map((e) => [
      e.spent_on,
      e.kind === 'depense' ? 'Dépense' : 'Remboursement',
      e.title,
      e.kind === 'depense' ? CATEGORY_LABEL[e.category] : '',
      e.currency === 'XPF' ? e.amount_minor : dec(minorToMajor(e.amount_minor, e.currency)),
      e.currency,
      dec(e.eur_cents / 100),
      name(e.paid_by),
      ...ids.map((i) => dec((e.shares.find((s) => s.user === i)?.cents ?? 0) / 100)),
      items.find((i) => i.id === e.item_id)?.title ?? '',
      e.notes ?? '',
    ]);
  return `\ufeff${[head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}
