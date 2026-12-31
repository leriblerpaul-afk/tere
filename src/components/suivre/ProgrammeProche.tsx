import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Tissu } from '@/components/Tissu';
import { Panel } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { TYPE_LABEL } from '@/domain/items';
import { blocDuMoment, blocsPrevus, type BlocPrevu, type Prevu, type Programme } from '@/domain/suivre';
import { hour, longDate, rangeLabel, timeOf } from '@/lib/dates';
import { spacing } from '@/theme/themes';

/** Tout l'itinéraire prévu, île par île. `cible` : l'étape touchée sur la carte. */
export function ProgrammeProche({ programme, today, cible }: { programme: Programme; today: string; cible: string | null }) {
  const blocs = blocsPrevus(programme);
  const [ouverts, setOuverts] = useState<string[]>(() => [cible ?? blocDuMoment(blocs, today) ?? blocs[0]?.id].filter((x): x is string => !!x));
  if (!blocs.length) return <Text tone="muted">L’itinéraire n’est pas encore décidé.</Text>;
  return (
    <View style={{ gap: spacing.lg }}>
      <Text tone="muted">C’est ce qui est prévu. Ça peut changer en route.</Text>
      {blocs.map((b) => (
        <Bloc key={b.id} bloc={b} ouvert={ouverts.includes(b.id)} onBasculer={() => setOuverts(ouverts.includes(b.id) ? ouverts.filter((x) => x !== b.id) : [...ouverts, b.id])} />
      ))}
    </View>
  );
}

function Bloc({ bloc, ouvert, onBasculer }: { bloc: BlocPrevu; ouvert: boolean; onBasculer: () => void }) {
  const { etape } = bloc;
  const titre = etape?.name ?? (bloc.id === 'avant' ? 'Le départ' : 'Le retour');
  const dates = etape ? rangeLabel(etape.from, etape.to!) : null;
  const bouton = { accessibilityRole: 'button' as const, 'aria-expanded': ouvert, accessibilityLabel: [titre, dates].filter(Boolean).join(', '), onPress: onBasculer };
  const encre = etape ? ile(etape.island).encre : undefined;
  return (
    <View style={{ gap: spacing.md }}>
      <Pressable {...bouton}>
        {etape ? (
          <Tissu island={etape.island} minHeight={92} motif={150}>
            <Text variant="title" style={{ color: encre }}>
              {titre}
            </Text>
            <Text style={{ color: encre }}>{dates}</Text>
          </Tissu>
        ) : (
          <Panel>
            <Text variant="subheading">{titre}</Text>
          </Panel>
        )}
      </Pressable>
      {ouvert ? (
        <View style={{ gap: spacing.lg }}>
          {bloc.nuits.map((n) => (
            <View key={n.id}>
              <Text variant="caption" tone="muted">
                Ils dorment ici{n.end ? `, ${rangeLabel(n.start.slice(0, 10), n.end.slice(0, 10))}` : ''}
              </Text>
              <Text variant="label">{n.title}</Text>
            </View>
          ))}
          {bloc.jours.map((j) => (
            <View key={j.day} style={{ gap: spacing.sm }}>
              <Text variant="subheading" accessibilityRole="header">
                {longDate(j.day).replace(/^./, (x) => x.toUpperCase())}
              </Text>
              {j.items.map((i) => (
                <Ligne key={i.id} prevu={i} />
              ))}
            </View>
          ))}
          {bloc.nuits.length || bloc.jours.length ? null : <Text tone="muted">Rien de fixé pour l’instant.</Text>}
        </View>
      ) : null}
    </View>
  );
}

function Ligne({ prevu }: { prevu: Prevu }) {
  const heure = timeOf(prevu.start);
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      <Text variant="label" tabular tone="primary" style={{ width: 62 }}>
        {heure ? hour(heure) : ''}
      </Text>
      <View style={{ flex: 1 }}>
        <Text>{prevu.title}</Text>
        <Text variant="caption" tone="muted">
          {TYPE_LABEL[prevu.type]}
        </Text>
      </View>
    </View>
  );
}
