import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { MotifId } from '@/design/motifs';

import { Motif } from './Motif';

/**
 * Le motif se déplie comme un tissu plié en quatre : d'abord la moitié droite, puis la gauche.
 * Chaque volet est la même découpe, recadrée ; « Réduire les animations » donne un simple fondu.
 */
export function MotifReveal({ id, fond, encre, size, cousu = true, delay = 120 }: { id: MotifId; fond: string; encre: string; size: number; cousu?: boolean; delay?: number }) {
  const reduced = useReducedMotion();
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  useEffect(() => {
    const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
    a.set(withDelay(delay, withTiming(1, { duration: reduced ? 200 : 480, easing: ease })));
    b.set(withDelay(delay + (reduced ? 0 : 360), withTiming(1, { duration: reduced ? 200 : 620, easing: ease })));
  }, [a, b, delay, reduced]);
  const half = size / 2;
  const right = useAnimatedStyle(() => (reduced ? { opacity: a.value } : { opacity: a.value > 0 ? 1 : 0, transform: [{ translateY: -half * (1 - a.value) }, { scaleY: Math.max(0.001, a.value) }, { translateY: half * (1 - a.value) }] }));
  const left = useAnimatedStyle(() => (reduced ? { opacity: b.value } : { opacity: b.value > 0 ? 1 : 0, transform: [{ translateX: half / 2 }, { scaleX: Math.max(0.001, b.value) }, { translateX: -half / 2 }] }));
  const m = <Motif id={id} fond={fond} encre={encre} size={size} cousu={cousu} />;
  return (
    <View style={{ width: size, height: size, flexDirection: 'row' }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ width: half, height: size, overflow: 'hidden' }, left]}>{m}</Animated.View>
      <Animated.View style={[{ width: half, height: size, overflow: 'hidden' }, right]}>
        <View style={{ marginLeft: -half }}>{m}</View>
      </Animated.View>
    </View>
  );
}
