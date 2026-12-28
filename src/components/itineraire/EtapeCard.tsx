import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Photo } from '@/components/Photo';
import { useFilesOf } from '@/components/PhotoStrip';
import { Tissu } from '@/components/Tissu';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useTrip } from '@/data/TripProvider';
import type { Item, Stage, Trip } from '@/data/tables';
import { pricedNights, STATUS_LABEL } from '@/domain/items';
import { nightsOf } from '@/domain/stages';
import { stageStatus } from '@/domain/timeline';
import { nightsLabel, plural, rangeLabel } from '@/lib/dates';
import { eurRound, priceEurCents } from '@/lib/money';
import { radius } from '@/theme/themes';

/** Carte d'étape : photo si vous en avez une, et toujours le tissu de l'île. */
export function EtapeCard({ stage, items, stages, trip }: { stage: Stage; items: Item[]; stages: Stage[]; trip: Trip }) {
  const i = ile(stage.island);
  const { files } = useTrip();
  // Pendant le voyage, vos propres photos remplacent peu à peu la photo trouvée d'avance.
  const jours = files.filter((f) => f.kind === 'photo' && f.owner_kind === 'day' && f.owner_id >= stage.arrive_on && f.owner_id < stage.depart_on);
  const own = [...useFilesOf('stage', stage.id), ...jours].sort((a, b) => Number(!!a.credit) - Number(!!b.credit));
  const cents = items.reduce((t, x) => t + (priceEurCents(x, pricedNights(x, stages), trip.usd_rate_micro) ?? 0), 0);
  const status = stageStatus(items);
  const where = stage.place && stage.place !== stage.name ? stage.place : null;
  const ink = { color: i.encre };
  const facts = [status ? STATUS_LABEL[status] : 'À organiser', cents ? `${eurRound(cents)} pour deux` : null, jours.length ? plural(jours.length, 'photo') : null].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${stage.name}, ${rangeLabel(stage.arrive_on, stage.depart_on)}, ${nightsLabel(nightsOf(stage))}, ${facts}`}
      onPress={() => router.push({ pathname: '/etape/[id]', params: { id: stage.id } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1, borderRadius: radius.lg, overflow: 'hidden' })}>
      {own[0] ? <Photo file={own[0]} style={{ width: '100%', height: 150 }} fallback={<View style={{ flex: 1, backgroundColor: i.fond }} />} /> : null}
      <Tissu island={stage.island} rounded={false} minHeight={own[0] ? 128 : 176} motif={own[0] ? 170 : 224}>
        <Text variant="title" numberOfLines={2} style={[ink, { fontSize: 31, lineHeight: 34 }]}>
          {stage.name}
        </Text>
        {where ? <Text style={ink}>{where}</Text> : null}
        <Text variant="label" style={[ink, { marginTop: 10 }]}>
          {rangeLabel(stage.arrive_on, stage.depart_on)}
        </Text>
        <Text variant="caption" style={ink}>
          {nightsLabel(nightsOf(stage))}
        </Text>
        <Text variant="caption" style={ink}>
          {facts}
        </Text>
      </Tissu>
    </Pressable>
  );
}
