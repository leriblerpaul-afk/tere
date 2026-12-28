import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DepenseForm } from '@/components/budget/DepenseForm';
import { goBack } from '@/components/ui/Screen';
import { useTrip } from '@/data/TripProvider';
import { categoryOf } from '@/domain/budget';
import { expenseDraft } from '@/domain/expense';
import { pricedNights } from '@/domain/items';
import { useComptes } from '@/data/useComptes';
import { paiementOf } from '@/domain/partage';
import { momentOf } from '@/domain/timeline';
import { debt, toInput } from '@/lib/money';
import { usePeople } from '@/providers/AuthProvider';

/** Nouvelle dépense, vide, préremplie depuis un élément, ou remboursement du solde. */
export default function NouvelleDepense() {
  const p = useLocalSearchParams<{ element?: string; remboursement?: string }>();
  const { trip, stages, items, expenses } = useTrip();
  const { me, partnerId, ids } = usePeople();
  const { toutes } = useComptes();
  const [initial] = useState(() => {
    const { today } = momentOf(trip, new Date());
    if (p.remboursement) {
      const d = debt(toutes, me, partnerId);
      return expenseDraft(me, ids, today, { kind: 'remboursement', mode: 'seul', currency: 'EUR', amount: d ? toInput(d.cents, 'EUR') : '', paidBy: d?.from ?? me, solo: d?.to ?? partnerId ?? me });
    }
    const item = items.find((i) => i.id === p.element);
    if (!item) return expenseDraft(me, ids, today);
    const factor = item.price_basis === 'par_personne' ? 2 : item.price_basis === 'par_nuit' ? pricedNights(item, stages) : 1;
    // Un acompte déjà saisi dans la même monnaie est retiré : on propose ce qu'il reste.
    const paid = expenses.filter((e) => e.item_id === item.id && e.currency === item.price_currency).reduce((t, e) => t + e.amount_minor, 0);
    const minor = item.price_minor === null ? null : Math.max(0, item.price_minor * factor - paid);
    const { payeur, pour } = paiementOf(item);
    return expenseDraft(me, ids, today, { ...(payeur && ids.includes(payeur) ? { paidBy: payeur, ...(ids.includes(pour) ? { mode: 'seul' as const, solo: pour } : {}) } : {}), title: item.title, category: categoryOf(item), itemId: item.id, currency: item.price_currency ?? 'XPF', amount: minor ? toInput(minor, item.price_currency ?? 'XPF') : '' });
  });
  return <DepenseForm title={p.remboursement ? 'Remboursement' : 'Nouvelle dépense'} initial={initial} onDone={() => goBack('/budget')} />;
}
