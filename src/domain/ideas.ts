import type { Item, ItemType, Like, Stage, Trip } from '@/data/tables';
import { daysBetween } from '@/lib/dates';
import { priceEurCents } from '@/lib/money';
import { uuid5 } from '@/lib/uuid5';

import { islandOf } from './items';

export interface Idea {
  item: Item;
  island: string | null;
  /** Prix pour deux, en centimes d'euro. */
  cents: number | null;
  /** Qui a mis un cœur. */
  hearts: string[];
}

/** Un seul cœur par personne et par idée, même mis sur deux appareils hors ligne. */
export const likeId = (itemId: string, userId: string) => uuid5(itemId, 'coeur', userId);

/** Idées (éléments sans date), double cœur d'abord, puis un cœur, puis les plus récentes. */
export function ideasOf(items: Item[], likes: Like[], stages: Stage[], trip: Pick<Trip, 'usd_rate_micro'>): Idea[] {
  const by = new Map<string, Set<string>>();
  for (const l of likes) by.set(l.item_id, (by.get(l.item_id) ?? new Set()).add(l.user_id));
  return items
    .filter((i) => !i.starts_at)
    .map((item) => ({ item, island: islandOf(item, stages), cents: priceEurCents(item, 1, trip.usd_rate_micro), hearts: [...(by.get(item.id) ?? [])] }))
    .sort((a, b) => b.hearts.length - a.hearts.length || (b.item.created_at ?? '').localeCompare(a.item.created_at ?? '') || a.item.id.localeCompare(b.item.id));
}

export type Budget = 'gratuit' | '50' | '150' | 'plus';
export const BUDGETS: { value: Budget; label: string }[] = [
  { value: 'gratuit', label: 'Gratuit' },
  { value: '50', label: 'Moins de 50 €' },
  { value: '150', label: '50 à 150 €' },
  { value: 'plus', label: 'Plus de 150 €' },
];

export interface IdeaFilter {
  island: string | null;
  type: ItemType | null;
  budget: Budget | null;
  loved: boolean;
}
export const NO_FILTER: IdeaFilter = { island: null, type: null, budget: null, loved: false };

export function filterIdeas(list: Idea[], f: IdeaFilter): Idea[] {
  return list.filter((i) => {
    if (f.island && i.island !== f.island) return false;
    if (f.type && i.item.type !== f.type) return false;
    if (f.loved && i.hearts.length < 2) return false;
    if (!f.budget) return true;
    if (i.cents === null) return false;
    const range = { gratuit: [0, 0], '50': [1, 4999], '150': [5000, 15000], plus: [15001, Infinity] }[f.budget];
    return i.cents >= range[0] && i.cents <= range[1];
  });
}

export const PRIX_ANCIEN = 90;
/** Une fiche importée sans source est « à vérifier » ; ce que vous écrivez vous-mêmes ne l'est pas. */
export const toCheck = (i: Pick<Item, 'ref' | 'sources'>) => !!i.ref && !i.sources?.length;
export const priceIsOld = (i: Pick<Item, 'checked_on' | 'price_minor'>, today: string) => !!i.checked_on && i.price_minor !== null && daysBetween(i.checked_on, today) > PRIX_ANCIEN;
