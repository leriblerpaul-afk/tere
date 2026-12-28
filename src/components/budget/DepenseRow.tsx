import { router } from 'expo-router';

import type { IconName } from '@/components/Icon';
import { Row } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import type { Expense, ExpenseCategory } from '@/data/tables';
import { useComptes } from '@/data/useComptes';
import { estAuto } from '@/domain/partage';
import { shortDate } from '@/lib/dates';
import { eur, formatMinor } from '@/lib/money';
import { usePeople } from '@/providers/AuthProvider';

export const CATEGORY_ICON: Record<ExpenseCategory, IconName> = { vols: 'plane', hebergement: 'bed', transport: 'boat', activites: 'mask', repas: 'fork', courses: 'bag', souvenirs: 'photo', autre: 'wallet' };

export function DepenseRow({ e, last, day = true }: { e: Expense; last?: boolean; day?: boolean }) {
  const { name, me } = usePeople();
  const { itemOf } = useComptes();
  const auto = estAuto(e);
  const avenir = auto && itemOf(e)?.status !== 'paye';
  const repay = e.kind === 'remboursement';
  const who = repay ? `${name(e.paid_by)} à ${name(e.shares[0]?.user)}` : `${avenir ? 'à payer' : 'payé'} par ${e.paid_by === me ? 'toi' : name(e.paid_by)}`;
  const foreign = e.currency !== 'EUR' ? formatMinor(e.amount_minor, e.currency) : null;
  const subtitle = [day ? shortDate(e.spent_on) : null, who, foreign].filter(Boolean).join(', ');
  return (
    <Row
      icon={repay ? 'swap' : CATEGORY_ICON[e.category]}
      title={e.title}
      subtitle={subtitle}
      label={`${e.title}, ${eur(e.eur_cents)}, ${subtitle}`}
      last={last}
      right={
        <Text variant="label" tabular>
          {eur(e.eur_cents)}
        </Text>
      }
      onPress={() => (auto ? router.push({ pathname: '/element/[id]', params: { id: e.item_id! } }) : router.push({ pathname: '/depense/[id]', params: { id: e.id } }))}
    />
  );
}
