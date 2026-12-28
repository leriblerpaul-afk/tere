import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

/** Surprise : environ une ouverture de la carte sur huit, une baleine saute au large. */
const CHANCE = 1 / 8;

export function Baleine({ w, h }: { w: number; h: number }) {
  const reduced = useReducedMotion();
  const [saut, setSaut] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (reduced || Math.random() > CHANCE) return;
    const t = setTimeout(() => setSaut({ x: w * 0.12 + Math.random() * w * 0.45, y: h * (0.62 + Math.random() * 0.16) }), 5000 + Math.random() * 9000);
    return () => clearTimeout(t);
  }, [reduced, w, h]);
  return saut ? <Saut {...saut} onEnd={() => setSaut(null)} /> : null;
}

function Saut({ x, y, onEnd }: { x: number; y: number; onEnd: () => void }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        100,
        withTiming(1, { duration: 1900, easing: Easing.linear }, (fini) => {
          'worklet';
          if (fini) scheduleOnRN(onEnd);
        }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Une parabole : elle sort de l'eau, bascule et replonge. Le bas du cadre cache le reste.
  const corps = useAnimatedStyle(() => ({ transform: [{ translateX: -18 + 46 * t.value }, { translateY: 84 - 300 * t.value * (1 - t.value) }, { rotate: `${-55 + 125 * t.value}deg` }] }));
  const ecume = useAnimatedStyle(() => ({ opacity: 1 - Math.abs(2 * t.value - 1) ** 4, transform: [{ scaleX: 0.5 + 0.7 * t.value }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: 116, height: 92 }} importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute', left: -20, right: -20, top: -30, bottom: 8, overflow: 'hidden' }}>
        <Animated.View style={[{ position: 'absolute', left: 28, top: 30 }, corps]}>
          <Svg width={78} height={50} viewBox="0 0 78 50">
            <Path d="M76 24C74 12 58 7 42 10C28 13 20 22 12 22C8 22 5 15 1 14C2 20 4 24 7 26C3 28 2 33 2 38C7 36 11 31 15 30C26 38 44 40 58 36C70 33 77 30 76 24Z" fill="#0A1C33" />
            <Path d="M75 27C70 33 60 37 48 37.500C56 34 66 31 75 27Z" fill="#DCE7F0" />
            <Path d="M46 31C42 39 35 45 27 47C29 40 33 34 39 30Z" fill="#16385A" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={[{ position: 'absolute', left: 18, bottom: 0 }, ecume]}>
        <Svg width={80} height={16} viewBox="0 0 80 16">
          <Path d="M2 10Q12 1 22 9Q32 0 42 9Q52 1 62 9Q70 3 78 10Q60 16 40 15Q18 16 2 10Z" fill="#FBF6EC" />
        </Svg>
      </Animated.View>
    </View>
  );
}
