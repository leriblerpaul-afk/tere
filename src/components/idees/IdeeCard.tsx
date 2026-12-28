import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { itemIcon, priceLabel } from '@/components/element/ItemRow';
import { Icon } from '@/components/Icon';
import { MotifIle } from '@/components/Motif';
import { Photo } from '@/components/Photo';
import { useFilesOf } from '@/components/PhotoStrip';
import { Tag } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { priceIsOld, toCheck, type Idea } from '@/domain/ideas';
import { TYPE_LABEL } from '@/domain/items';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { CoeurButton } from './CoeurButton';

/** Fiche d'une idée : photo ou tissu, l'essentiel, le cœur et « Placer ». */
export function IdeeCard({ idea, today }: { idea: Idea; today: string }) {
  const c = useColors();
  const { item, island, hearts } = idea;
  const photos = useFilesOf('item', item.id);
  const i = ile(island ?? 'tahiti');
  const text = item.why ?? item.notes;
  const best = item.reviews?.find((r) => typeof r.note === 'number');
  const cloth = (
    <View style={{ flex: 1, minHeight: 132, backgroundColor: island ? i.fond : c.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {island ? <MotifIle island={island} size={230} /> : <Icon name={itemIcon(item)} size={54} color={c.textMuted} />}
    </View>
  );
  const open = () => router.push({ pathname: '/element/[id]', params: { id: item.id } });
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={[item.title, island ? i.nom : null, TYPE_LABEL[item.type], priceLabel(item)].filter(Boolean).join(', ')} onPress={open} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <View style={{ height: photos.length ? 190 : 132 }}>{photos[0] ? <Photo file={photos[0]} style={{ width: '100%', height: '100%' }} fallback={cloth} /> : cloth}</View>
        <View style={{ padding: spacing.lg, paddingBottom: spacing.sm, gap: 4 }}>
          <Text variant="heading" style={{ paddingRight: 8 }}>
            {item.title}
          </Text>
          <Text variant="caption" tone="muted">
            {[TYPE_LABEL[item.type], island ? i.nom : null, item.place].filter(Boolean).join(', ')}
          </Text>
          {text ? (
            <Text numberOfLines={3} style={{ marginTop: 4 }}>
              {text}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: 6 }}>
            {priceLabel(item) ? <Tag text={priceLabel(item)} /> : null}
            {best ? <Tag text={`${String(best.note).replace('.', ',')} sur ${best.sur ?? 5}, ${best.site}`} /> : null}
            {toCheck(item) ? <Tag text="À vérifier" bg={c.sun} fg={c.onSun} /> : null}
            {priceIsOld(item, today) ? <Tag text="Prix à recontrôler" bg={c.sun} fg={c.onSun} /> : null}
          </View>
        </View>
      </Pressable>
      <View style={{ position: 'absolute', top: spacing.sm, right: spacing.sm }}>
        <CoeurButton itemId={item.id} hearts={hearts} title={item.title} />
      </View>
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, paddingTop: spacing.xs, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Mettre dans l’itinéraire" icon="calendar" small onPress={() => router.push({ pathname: '/element/[id]/placer', params: { id: item.id } })} />
      </View>
    </View>
  );
}
