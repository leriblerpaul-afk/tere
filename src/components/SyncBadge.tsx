import { View } from 'react-native';

import { useSyncState } from '@/data/DataProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

import { Text } from './ui/Text';

/** Une ligne discrète sous le titre : hors ligne, à envoyer, refusé. Invisible quand tout est à jour. */
export function SyncBadge({ color }: { color?: string }) {
  const c = useColors();
  const { status, pending, rejected } = useSyncState();
  let label: string | null = null;
  let dot = c.textMuted;
  if (status === 'offline') label = pending > 0 ? `Hors ligne, ${pending} à envoyer` : 'Hors ligne';
  else if (rejected > 0 || status === 'error') {
    label = rejected > 0 ? `${rejected} modification${rejected > 1 ? 's' : ''} non envoyée${rejected > 1 ? 's' : ''}` : 'Synchro en pause';
    dot = c.danger;
  } else if (pending > 0) label = `${pending} à envoyer`;
  if (!label) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color ?? dot }} />
      <Text variant="caption" maxFontSizeMultiplier={1.3} style={{ color: color ?? c.textMuted }}>
        {label}
      </Text>
    </View>
  );
}
