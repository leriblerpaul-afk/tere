import { useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { useColors } from '@/theme/ThemeProvider';

/** Séparation en points de couture. */
export function Couture({ color, style, inset = 0 }: { color?: string; style?: ViewStyle; inset?: number }) {
  const c = useColors();
  const [w, setW] = useState(0);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: 2, marginHorizontal: inset }, style]} aria-hidden importantForAccessibility="no-hide-descendants">
      {w > 0 ? (
        <Svg width={w} height={2}>
          <Line x1={0} y1={1} x2={w} y2={1} stroke={color ?? c.border} strokeWidth={1.4} strokeDasharray="7 5" />
        </Svg>
      ) : null}
    </View>
  );
}

/** Fil vertical qui relie deux étapes. */
export function Fil({ height = 40, color, dash = '5 5' }: { height?: number; color?: string; dash?: string }) {
  const c = useColors();
  return (
    <Svg width={4} height={height} accessible={false}>
      <Line x1={2} y1={0} x2={2} y2={height} stroke={color ?? c.textMuted} strokeWidth={2.4} strokeDasharray={dash} />
    </Svg>
  );
}
