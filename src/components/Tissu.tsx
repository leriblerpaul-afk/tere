import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { ile } from '@/content/iles';
import { radius, spacing } from '@/theme/themes';

import { Decoupe } from './itineraire/Pose';
import { Motif } from './Motif';

/** Pan de tissu aux couleurs d'une île, son motif coupé par le bord droit. */
export function Tissu({ island, children, minHeight = 176, motif = 224, style, rounded = true }: { island: string; children: ReactNode; minHeight?: number; motif?: number; style?: ViewStyle; rounded?: boolean }) {
  const i = ile(island);
  return (
    <View style={[{ backgroundColor: i.fond, minHeight, overflow: 'hidden', borderRadius: rounded ? radius.lg : 0, justifyContent: 'center' }, style]}>
      <View style={{ position: 'absolute', right: -motif * 0.28, top: 0, bottom: 0, justifyContent: 'center' }} importantForAccessibility="no-hide-descendants" aria-hidden>
        <Decoupe>
        <Motif id={i.motif} fond={i.fond} encre={i.encre} size={motif} cousu />
        </Decoupe>
      </View>
      <View style={{ padding: spacing.lg, paddingRight: motif * 0.66, gap: 2 }}>{children}</View>
    </View>
  );
}
