import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Motif } from '@/components/Motif';
import type { MotifId } from '@/design/motifs';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

import { Text } from './Text';

interface EmptyStateProps {
  title: string;
  message?: string;
  action?: ReactNode;
  motif?: MotifId;
}

/** Écran vide : un motif, ce qui viendra ici, et quoi faire. */
export function EmptyState({ title, message, action, motif = 'tiare' }: EmptyStateProps) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.md }}>
      <Motif id={motif} fond={c.background} encre={c.primary} size={168} cousu />
      <Text variant="heading" center>
        {title}
      </Text>
      {message ? (
        <Text tone="muted" center style={{ maxWidth: 340 }}>
          {message}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: spacing.sm, gap: spacing.sm, alignSelf: 'stretch', alignItems: 'center' }}>{action}</View> : null}
    </View>
  );
}
