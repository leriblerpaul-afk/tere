import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Barre, Repere } from '@/components/budget/Barre';
import { priceLabel } from '@/components/element/ItemRow';
import { DepenseRow } from '@/components/budget/DepenseRow';
import { Equilibre } from '@/components/budget/Equilibre';
import { QuiPaieElement } from '@/components/budget/QuiPaie';
import { Row, Section } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { TabScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useTrip } from '@/data/TripProvider';
import { useComptes } from '@/data/useComptes';
import { budgetSummary, CATEGORIES, CATEGORY_LABEL, upcomingPayments } from '@/domain/budget';
import { sansPayeur } from '@/domain/partage';
import { plural, shortDate } from '@/lib/dates';
import { eur, eurRound } from '@/lib/money';
import { usePeople } from '@/providers/AuthProvider';
import { spacing } from '@/theme/themes';

export default function BudgetScreen() {
  const { trip, stages, items, expenses } = useTrip();
  const { toutes, reglees } = useComptes();
  const { ids } = usePeople();
  const aDire = useMemo(() => sansPayeur(items, expenses, ids), [items, expenses, ids]);
  const b = useMemo(() => budgetSummary(trip, items, reglees, stages), [trip, items, reglees, stages]);
  const next = useMemo(() => upcomingPayments(trip, items, expenses, stages), [trip, items, expenses, stages]);
  const recent = [...toutes].sort((x, y) => y.spent_on.localeCompare(x.spent_on) || (y.created_at ?? '').localeCompare(x.created_at ?? '')).slice(0, 4);
  const targets = trip.budget_by_category ?? {};
  const shown = CATEGORIES.filter((k) => b.byCategory[k].prevu > 0 || targets[k]);
  const max = Math.max(...shown.map((k) => Math.max(b.byCategory[k].prevu, targets[k] ?? 0)), 1);
  const empty = b.prevu === 0 && !trip.budget_cents;
  const left = trip.budget_cents ? trip.budget_cents - b.prevu : null;
  const nameOf = (id: string | null) => stages.find((s) => s.id === id)?.name ?? 'Hors étapes';
  const maxDay = Math.max(...b.byDay.map((d) => d.cents), 1);
  const maxStage = Math.max(...b.byStage.map((d) => d.cents), 1);

  return (
    <TabScreen title="Budget" action={<IconButton icon="swap" label="Convertir des francs pacifiques" onPress={() => router.push('/convertisseur')} />}>
      <Equilibre />
      {aDire.length ? (
        <Section title={`Qui paie ? ${plural(aDire.length, 'prix', 'prix')} à préciser`}>
            <View style={{ gap: 2 }}>
              <Text variant="label">{aDire[0].title}</Text>
              <Text tone="muted">{[priceLabel(aDire[0]), aDire[0].starts_at ? shortDate(aDire[0].starts_at) : null].filter(Boolean).join(', ')}</Text>
            </View>
            <QuiPaieElement key={aDire[0].id} item={aDire[0]} titre="Qui paie ou va payer ?" />
        </Section>
      ) : null}
      <Button title="Ajouter une dépense" icon="plus" onPress={() => router.push('/depense/nouvelle')} />

      {empty ? (
        <EmptyState title="Rien de compté pour l’instant" message="Le prévu se remplit avec les prix de l’itinéraire, le payé avec vos dépenses." motif="nacre" action={<Button title="Fixer un budget" kind="secondary" onPress={() => router.push('/budget-vise')} />} />
      ) : (
        <Section title="Tout le voyage" right={<IconButton icon="edit" label="Modifier le budget visé" onPress={() => router.push('/budget-vise')} />}>
          <Barre line={b} max={Math.max(b.prevu, trip.budget_cents ?? 0)} target={trip.budget_cents} height={22} />
          {(['paye', 'engage', 'prevu'] as const).map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Repere force={k} />
              <Text style={{ flex: 1 }}>{{ paye: 'Payé', engage: 'Engagé, avec les réservations', prevu: 'Prévu en tout' }[k]}</Text>
              <Text variant="label" tabular>
                {eurRound(b[k])}
              </Text>
            </View>
          ))}
          {left !== null ? (
            <Text tone={left < 0 ? 'danger' : 'muted'}>{left < 0 ? `${eurRound(-left)} de plus que le budget visé (${eurRound(trip.budget_cents!)}).` : `Il reste ${eurRound(left)} sur le budget visé (${eurRound(trip.budget_cents!)}).`}</Text>
          ) : null}
          {b.reste > 0 ? <Text tone="muted">Réservé et encore à régler : {eurRound(b.reste)}.</Text> : null}
          {b.sansPrix ? <Text tone="muted">{plural(b.sansPrix, 'élément')} sans prix, pas compté{b.sansPrix > 1 ? 's' : ''}.</Text> : null}
        </Section>
      )}

      {shown.length ? (
        <Section title="Par catégorie">
          {shown.map((k) => {
            const l = b.byCategory[k];
            const over = targets[k] ? l.prevu > targets[k]! : false;
            return (
              <View key={k} accessible accessibilityLabel={`${CATEGORY_LABEL[k]} : prévu ${eurRound(l.prevu)}, payé ${eurRound(l.paye)}${targets[k] ? `, visé ${eurRound(targets[k]!)}` : ''}`} style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <Text style={{ flex: 1 }}>{CATEGORY_LABEL[k]}</Text>
                  <Text variant="label" tabular tone={over ? 'danger' : 'default'}>
                    {eurRound(l.prevu)}
                    {targets[k] ? ` sur ${eurRound(targets[k]!)}` : ''}
                  </Text>
                </View>
                <Barre line={l} max={max} target={targets[k]} />
              </View>
            );
          })}
        </Section>
      ) : null}

      {next.length ? (
        <Section title="Prochains paiements">
          <View>
            {next.slice(0, 5).map(({ item, cents }, i) => (
              <Row
                key={item.id}
                title={item.title}
                subtitle={item.starts_at ? shortDate(item.starts_at) : 'Sans date'}
                last={i === Math.min(next.length, 5) - 1}
                right={
                  <Text variant="label" tabular>
                    {eur(cents)}
                  </Text>
                }
                onPress={() => router.push({ pathname: '/depense/nouvelle', params: { element: item.id } })}
              />
            ))}
          </View>
        </Section>
      ) : null}

      {recent.length ? (
        <Section title="Nos dépenses">
          <View>
            {recent.map((e, i) => (
              <DepenseRow key={e.id} e={e} last={i === recent.length - 1} />
            ))}
          </View>
          <Button title={`Voir les ${toutes.length} lignes`} kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/depenses')} />
        </Section>
      ) : null}

      {b.byDay.length > 1 ? (
        <Section title="Dépensé par jour">
          {b.byDay.map((d) => (
            <Ligne key={d.day} label={shortDate(d.day)} cents={d.cents} max={maxDay} />
          ))}
        </Section>
      ) : null}
      {b.byStage.length > 1 ? (
        <Section title="Dépensé par étape">
          {b.byStage.map((d) => (
            <Ligne key={d.stageId ?? 'hors'} label={nameOf(d.stageId)} cents={d.cents} max={maxStage} />
          ))}
        </Section>
      ) : null}
    </TabScreen>
  );
}

function Ligne({ label, cents, max }: { label: string; cents: number; max: number }) {
  return (
    <View accessible accessibilityLabel={`${label} : ${eur(cents)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Text variant="caption" style={{ width: 92 }} numberOfLines={1}>
        {label}
      </Text>
      <View style={{ flex: 1 }}>
        <Barre line={{ prevu: 0, engage: 0, paye: cents }} max={max} />
      </View>
      <Text variant="caption" tabular style={{ minWidth: 72, textAlign: 'right' }}>
        {eur(cents)}
      </Text>
    </View>
  );
}
