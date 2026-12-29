import { useEffect } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { VAA } from '@/design/ciel';

/** La pirogue du compte à rebours : elle tangue doucement, et avance vers l'île au fil des semaines. */
export function Pirogue({ x, coque, oiseaux }: { x: number; coque: string; oiseaux: boolean }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduced) t.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [reduced, t]);
  const houle = useAnimatedStyle(() => ({ transform: [{ translateY: 2 * t.value }, { rotate: `${-2 + 4 * t.value}deg` }] }));
  return (
    <>
      {oiseaux ? (
        <Svg width={64} height={30} style={{ position: 'absolute', left: x + 62, bottom: 52 }}>
          <Path d="M4 14Q10 7 15 13Q20 7 27 12M34 24Q39 18 43 23Q48 18 54 22M42 8Q46 3 50 7Q54 3 59 6" fill="none" stroke={coque} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      ) : null}
      <Animated.View style={[{ position: 'absolute', left: x, bottom: -1 }, houle]}>
        <Svg width={60} height={40} viewBox="0 0 60 40">
          <Path d={VAA.balancier} fill={coque} />
          <Path d={VAA.mat} fill={coque} />
          <Path d={VAA.voile} fill="#C92A36" />
          <Path d={VAA.coque} fill={coque} />
        </Svg>
      </Animated.View>
    </>
  );
}
