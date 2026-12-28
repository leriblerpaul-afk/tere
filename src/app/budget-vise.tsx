import { useState } from 'react';
import { View } from 'react-native';

import { Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import type { ExpenseCategory } from '@/data/tables';
import { updateTrip } from '@/data/tripActions';
import { useTrip } from '@/data/TripProvider';
import { CATEGORIES, CATEGORY_LABEL } from '@/domain/budget';
import { eurRound, parseAmount, toInput } from '@/lib/money';
import { spacing } from '@/theme/themes';

export default function BudgetViseScreen() {
  const { store } = useData();
  const { trip } = useTrip();
  const [total, setTotal] = useState(trip.budget_cents ? toInput(trip.budget_cents, 'EUR') : '');
  const [by, setBy] = useState<Partial<Record<ExpenseCategory, string>>>(() => Object.fromEntries(Object.entries(trip.budget_by_category ?? {}).map(([k, v]) => [k, toInput(v!, 'EUR')])));
  const read = (t: string | undefined) => (t?.trim() ? parseAmount(t, 'EUR') : 0);
  const cats = CATEGORIES.map((k) => [k, read(by[k])] as const);
  const bad = read(total) === null || cats.some(([, v]) => v === null);
  const sum = cats.reduce((t, [, v]) => t + (v ?? 0), 0);
  return (
    <SubScreen
      title="Budget visé"
      modal
      footer={
        <Button
          title="Enregistrer"
          disabled={bad}
          onPress={async () => {
            await updateTrip(store, trip, { budget_cents: read(total) || sum || null, budget_by_category: sum ? Object.fromEntries(cats.filter(([, v]) => v)) : null });
            goBack('/budget');
          }}
        />
      }>
      <TextField label="Pour vous deux, vols compris, en euros" value={total} onChangeText={setTotal} keyboardType="decimal-pad" error={read(total) === null ? 'Un montant en euros.' : null} />
      <Section title="Par catégorie, si tu veux">
        <View style={{ gap: spacing.md }}>
          {CATEGORIES.map((k) => (
            <TextField key={k} label={CATEGORY_LABEL[k]} value={by[k] ?? ''} onChangeText={(v) => setBy({ ...by, [k]: v })} keyboardType="decimal-pad" error={read(by[k]) === null ? 'Un montant en euros.' : null} />
          ))}
        </View>
        {sum ? <Text tone="muted">Total des catégories : {eurRound(sum)}</Text> : null}
      </Section>
    </SubScreen>
  );
}
