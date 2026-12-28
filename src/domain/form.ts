import { ile } from '@/content/iles';
import type { Currency, Item, ItemStatus, ItemType, PriceBasis, Stage } from '@/data/tables';
import { addDays, dayOf, timeOf } from '@/lib/dates';
import { parseAmount, toInput } from '@/lib/money';
import { TAHITI } from '@/lib/tz';

import { detail, stageOfDay, TYPE_FIELDS } from './items';
import { avecPaiement, DEUX, paiementOf, type Paiement } from './partage';

/** Brouillon d'un élément : ce que montrent les champs, avant vérification. */
export interface Draft {
  type: ItemType;
  title: string;
  day: string | null;
  start: string | null;
  endDay: string | null;
  end: string | null;
  tz: string;
  endTz: string;
  island: string | null;
  price: string;
  currency: Currency;
  basis: PriceBasis;
  paiement: Paiement;
  place: string;
  phone: string;
  url: string;
  notes: string;
  cancelBefore: string | null;
  bookingRef: string;
  status: ItemStatus;
  mode: string;
  extra: Record<string, string>;
}

export function emptyDraft(type: ItemType = 'activite', patch: Partial<Draft> = {}): Draft {
  return {
    type, title: '', day: null, start: null, endDay: null, end: null, tz: TAHITI, endTz: TAHITI, island: null, price: '', currency: 'XPF', basis: 'total', paiement: { payeur: null, pour: DEUX },
    place: '', phone: '', url: '', notes: '', cancelBefore: null, bookingRef: '', status: 'choisi', mode: 'avion', extra: {}, ...patch,
  };
}

export function draftOf(i: Item): Draft {
  const extra: Record<string, string> = {};
  for (const f of TYPE_FIELDS[i.type]) extra[f.key] = detail(i, f.key);
  return {
    type: i.type,
    title: i.title,
    day: i.starts_at ? dayOf(i.starts_at) : null,
    start: timeOf(i.starts_at),
    endDay: i.ends_at ? dayOf(i.ends_at) : null,
    end: timeOf(i.ends_at),
    tz: i.tz ?? TAHITI,
    endTz: i.end_tz ?? i.tz ?? TAHITI,
    island: detail(i, 'ile') || null,
    price: i.price_minor === null ? '' : toInput(i.price_minor, i.price_currency ?? 'XPF'),
    currency: i.price_currency ?? 'XPF',
    basis: i.price_basis ?? 'total',
    paiement: paiementOf(i),
    place: i.place ?? '',
    phone: i.phone ?? '',
    url: i.url ?? '',
    notes: i.notes ?? '',
    cancelBefore: i.cancel_before ? dayOf(i.cancel_before) : null,
    bookingRef: i.booking_ref ?? '',
    status: i.status,
    mode: detail(i, 'mode') || 'avion',
    extra,
  };
}

/** « exemple.pf » → « https://exemple.pf » ; null si ce n'est pas une adresse web. */
export function cleanUrl(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const full = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  return /^https?:\/\/[^\s/.]+\.[^\s]+$/i.test(full) ? full : null;
}

export type FormErrors = Partial<Record<'title' | 'price' | 'url' | 'end', string>>;

const text = (s: string) => s.trim() || null;

/** Vérifie le brouillon et le transforme en colonnes. Garde les détails que le formulaire ne connaît pas. */
export function readDraft(d: Draft, stages: Stage[], existing?: Item | null): { errors: FormErrors; values: Partial<Item> | null } {
  const errors: FormErrors = {};
  if (!d.title.trim()) errors.title = 'Donne-lui un titre.';
  const minor = d.price.trim() ? parseAmount(d.price, d.currency) : null;
  if (d.price.trim() && minor === null) errors.price = 'Un montant, par exemple 12000 ou 84,20.';
  const url = cleanUrl(d.url);
  if (d.url.trim() && !url) errors.url = 'Cette adresse ne ressemble pas à un site.';

  const lodging = d.type === 'hebergement';
  const starts = d.day ? d.day + (d.start && !lodging ? `T${d.start}` : '') : null;
  let ends: string | null = null;
  if (d.day) {
    if (lodging) ends = d.endDay && d.endDay > d.day ? d.endDay : addDays(d.day, 1);
    else if (d.end) ends = `${d.endDay ?? d.day}T${d.end}`;
    else if (d.endDay && d.endDay !== d.day) ends = d.endDay;
  }
  if (lodging && d.day && d.endDay && d.endDay <= d.day) errors.end = 'Le départ doit être après l’arrivée.';
  const endTz = d.type === 'transport' ? d.endTz : d.tz;
  // Un vol peut arriver « avant » d'être parti : on ne compare que dans un même fuseau.
  if (!lodging && starts && ends && d.tz === endTz && ends.length === starts.length && ends < starts) errors.end = 'La fin est avant le début.';
  if (Object.keys(errors).length) return { errors, values: null };

  const own = existing?.stage_id ? stages.find((s) => s.id === existing.stage_id) : null;
  const stillThere = own && d.day && own.arrive_on <= d.day && d.day <= own.depart_on;
  const stage = d.day ? (stillThere ? own : stageOfDay(stages, d.day)) : null;
  const details: Record<string, unknown> = { ...avecPaiement(existing?.details ?? null, minor === null ? { payeur: null, pour: DEUX } : d.paiement) };
  for (const [k, v] of Object.entries(d.extra)) {
    if (v.trim()) details[k] = v.trim();
    else delete details[k];
  }
  if (d.type === 'transport') details.mode = d.mode;
  if (!d.day && d.island) details.ile = d.island;
  else if (!d.day) delete details.ile;
  const status: ItemStatus = d.day ? (d.status === 'idee' && !existing?.starts_at ? 'choisi' : d.status) : d.status === 'reserve' || d.status === 'paye' ? d.status : 'idee';
  return {
    errors,
    values: {
      type: d.type,
      title: d.title.trim().slice(0, 200),
      starts_at: starts,
      ends_at: ends,
      tz: d.day ? (d.type === 'transport' ? d.tz : stage ? ile(stage.island).tz : d.tz) : null,
      end_tz: d.day && d.type === 'transport' && endTz !== d.tz ? endTz : null,
      stage_id: stage?.id ?? null,
      status,
      place: text(d.place),
      phone: text(d.phone),
      url,
      notes: text(d.notes),
      price_minor: minor,
      price_currency: minor === null ? null : d.currency,
      price_basis: minor === null ? null : d.basis,
      cancel_before: d.cancelBefore,
      booking_ref: text(d.bookingRef),
      details: Object.keys(details).length ? details : null,
    },
  };
}
