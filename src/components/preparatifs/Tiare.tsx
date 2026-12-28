import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useColors } from '@/theme/ThemeProvider';

// Tiare Tahiti : sept pétales étroits, un peu en hélice.
const PETAL = 'M0-3C-6-9-7-17 1-23 7-17 6-9 0-3Z';
const TURNS = [0, 1, 2, 3, 4, 5, 6].map((k) => (k * 360) / 7);

function Fleur({ size, petal, heart, bud }: { size: number; petal: string; heart: string; bud?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-25 -25 50 50" accessible={false}>
      {TURNS.map((a) => (
        <G key={a} transform={`rotate(${a})`}>
          <Path d={PETAL} fill={petal} stroke={bud} strokeWidth={bud ? 1.4 : 0} />
        </G>
      ))}
      <Circle r={4.4} fill={heart} />
    </Svg>
  );
}

/** Case à cocher : la tiare s'ouvre quand c'est fait. */
export function Tiare({ on, size = 34, animate = true }: { on: boolean; size?: number; animate?: boolean }) {
  const c = useColors();
  const reduced = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(animate ? withTiming(on ? 1 : 0, { duration: reduced ? 150 : on ? 420 : 180, easing: Easing.bezier(0.2, 0.9, 0.25, 1.15) }) : on ? 1 : 0);
  }, [on, animate, reduced, v]);
  const style = useAnimatedStyle(() => (reduced ? { opacity: v.value } : { opacity: Math.min(1, v.value * 3), transform: [{ scale: 0.3 + 0.7 * v.value }, { rotate: `${-70 * (1 - v.value)}deg` }] }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
      {on ? null : <View style={{ position: 'absolute', width: size * 0.72, height: size * 0.72, borderRadius: size, borderWidth: 2, borderColor: c.primary }} />}
      <Animated.View style={style}>
        <Fleur size={size} petal={c.primary} heart={c.background} />
      </Animated.View>
    </View>
  );
}

/** Couronne : une fleur par thème, ouverte quand le thème est terminé. */
export function Couronne({ done, size = 132, children }: { done: boolean[]; size?: number; children?: React.ReactNode }) {
  const c = useColors();
  const r = size / 2;
  const f = Math.min(40, (Math.PI * (size - 34)) / done.length - 2);
  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={r} cy={r} r={r - f / 2} fill="none" stroke={c.border} strokeWidth={2} strokeDasharray="7 5" />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      {done.map((on, k) => {
        const a = (k / done.length) * 2 * Math.PI - Math.PI / 2;
        return (
          <View key={k} style={{ position: 'absolute', left: r + (r - f / 2) * Math.cos(a) - f / 2, top: r + (r - f / 2) * Math.sin(a) - f / 2, width: f, height: f, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: f * 0.8, height: f * 0.8, borderRadius: f, backgroundColor: c.background }} />
            <Tiare on={on} size={f} />
          </View>
        );
      })}
    </View>
  );
}
