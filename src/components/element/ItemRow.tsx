import { router } from 'expo-router';

import type { IconName } from '@/components/Icon';
import { Row, Tag } from '@/components/ui/Bits';
import type { Item, ItemStatus } from '@/data/tables';
import { detail, STATUS_LABEL, transportMode, TYPE_LABEL } from '@/domain/items';
import { dayOf, daysBetween, hour, timeOf } from '@/lib/dates';
import { formatMinor } from '@/lib/money';
import { useColors } from '@/theme/ThemeProvider';

export function itemIcon(i: Pick<Item, 'type' | 'title' | 'details'>): IconName {
  if (i.type === 'transport') return ({ avion: 'plane', ferry: 'boat', voiture: 'car', navette: 'shuttle', autre: 'route' } as const)[transportMode(i)];
  return ({ hebergement: 'bed', activite: 'mask', repas: 'fork', note: 'note' } as const)[i.type];
}

/** « 8 h 15 à 9 h 05 », avec le décalage de jours : « 23 h à 5 h (+1 j) ». */
export function timeLabel(i: Pick<Item, 'starts_at' | 'ends_at'>): string {
  const a = timeOf(i.starts_at);
  const b = timeOf(i.ends_at);
  if (!a) return '';
  const plus = b ? daysBetween(dayOf(i.starts_at!), dayOf(i.ends_at!)) : 0;
  return b ? `${hour(a)} à ${hour(b)}${plus ? ` (${plus > 0 ? '+' : ''}${plus} j)` : ''}` : hour(a);
}

export function priceLabel(i: Pick<Item, 'price_minor' | 'price_currency' | 'price_basis'>): string {
  if (i.price_minor === null || !i.price_currency) return '';
  if (i.price_minor === 0) return 'Gratuit';
  const base = i.price_basis === 'par_personne' ? ' par personne' : i.price_basis === 'par_nuit' ? ' par nuit' : '';
  return formatMinor(i.price_minor, i.price_currency) + base;
}

export function StatusTag({ status }: { status: ItemStatus }) {
  const c = useColors();
  const [bg, fg] = { idee: [c.surfaceAlt, c.text], choisi: [c.sun, c.onSun], reserve: [c.primary, c.onPrimary], paye: [c.leaf, c.onLeaf] }[status];
  return <Tag text={STATUS_LABEL[status]} bg={bg} fg={fg} />;
}

export function ItemRow({ item, last, day }: { item: Item; last?: boolean; day?: string }) {
  const route = item.type === 'transport' && detail(item, 'de') && detail(item, 'vers') ? `${detail(item, 'de')} vers ${detail(item, 'vers')}` : '';
  const subtitle = [day, item.type === 'hebergement' ? item.place : timeLabel(item) || route || item.place, priceLabel(item)].filter(Boolean).join(', ');
  return (
    <Row
      icon={itemIcon(item)}
      title={item.title}
      subtitle={subtitle || null}
      right={item.type === 'note' ? undefined : <StatusTag status={item.status} />}
      label={`${TYPE_LABEL[item.type]} : ${item.title}, ${STATUS_LABEL[item.status]}${subtitle ? `, ${subtitle}` : ''}`}
      last={last}
      onPress={() => router.push({ pathname: '/element/[id]', params: { id: item.id } })}
    />
  );
}
