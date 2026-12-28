import { useMemo } from 'react';
import { View } from 'react-native';

import { DepenseRow } from '@/components/budget/DepenseRow';
import { showError } from '@/components/PhotoStrip';
import { Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import type { Expense } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { useComptes } from '@/data/useComptes';
import { expensesCsv } from '@/domain/expense';
import { longDate } from '@/lib/dates';
import { shareText } from '@/lib/files';
import { usePeople } from '@/providers/AuthProvider';

export default function DepensesScreen() {
  const { items } = useTrip();
  const { toutes: expenses } = useComptes();
  const { ids, name } = usePeople();
  const days = useMemo(() => {
    const m = new Map<string, Expense[]>();
    for (const e of [...expenses].sort((a, b) => b.spent_on.localeCompare(a.spent_on) || (b.created_at ?? '').localeCompare(a.created_at ?? ''))) m.set(e.spent_on, [...(m.get(e.spent_on) ?? []), e]);
    return [...m];
  }, [expenses]);
  return (
    <SubScreen title="Toutes les dépenses" fallback="/budget">
      {expenses.length ? (
        <Button title="Exporter en tableau (CSV)" icon="download" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => Promise.resolve(shareText('tere-depenses.csv', 'text/csv', expensesCsv(expenses, items, ids, name))).catch(showError)} />
      ) : (
        <EmptyState title="Aucune dépense" motif="nacre" />
      )}
      {days.map(([day, list]) => (
        <Section key={day} title={longDate(day).replace(/^./, (x) => x.toUpperCase())}>
          <View>
            {list.map((e, i) => (
              <DepenseRow key={e.id} e={e} day={false} last={i === list.length - 1} />
            ))}
          </View>
        </Section>
      ))}
    </SubScreen>
  );
}
