import { useEffect, useRef, useState } from 'react';
import { Platform, RefreshControl, useWindowDimensions, type GestureResponderEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useData } from '@/data/DataProvider';
import { useColors } from '@/theme/ThemeProvider';

const SEUIL = 62;
const PERIODE = 72;

/**
 * Tirer pour actualiser : une vague descend du haut de l'écran.
 * Android a déjà ce geste ; dans Safari il n'existe pas, on le suit nous-mêmes.
 */
export function useVague() {
  const { syncNow } = useData();
  const c = useColors();
  const [encours, setEncours] = useState(false);
  const tire = useSharedValue(0);
  const haut = useRef(0);
  const depart = useRef<number | null>(null);

  const actualiser = () => {
    setEncours(true);
    tire.set(withTiming(SEUIL, { duration: 180 }));
    // Assez long pour voir la vague, même quand la synchro répond tout de suite.
    void Promise.allSettled([syncNow(), new Promise((r) => setTimeout(r, 700))]).then(() => {
      setEncours(false);
      tire.set(withTiming(0, { duration: 320 }));
    });
  };
  const lacher = () => {
    if (depart.current === null) return;
    depart.current = null;
    if (tire.get() >= SEUIL && !encours) actualiser();
    else if (!encours) tire.set(withTiming(0, { duration: 220 }));
  };

  const props = {
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      haut.current = e.nativeEvent.contentOffset.y;
    },
    scrollEventThrottle: 32,
    ...(Platform.OS === 'web'
      ? {
          onTouchStart: (e: GestureResponderEvent) => {
            depart.current = haut.current <= 0 && !encours ? e.nativeEvent.touches[0].pageY : null;
          },
          onTouchMove: (e: GestureResponderEvent) => {
            if (depart.current === null) return;
            const d = e.nativeEvent.touches[0].pageY - depart.current;
            if (haut.current > 0 || d < -8) depart.current = null;
            tire.set(depart.current === null ? 0 : Math.min(SEUIL + 18, Math.max(0, d - 12) * 0.5));
          },
          onTouchEnd: lacher,
          onTouchCancel: lacher,
        }
      : { refreshControl: <RefreshControl refreshing={encours} tintColor={c.primary} colors={[c.primary]} onRefresh={actualiser} /> }),
  };
  return { props, vague: <Vague tire={tire} encours={encours} /> };
}

function Vague({ tire, encours }: { tire: SharedValue<number>; encours: boolean }) {
  const c = useColors();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!encours || reduced) return;
    x.set(withRepeat(withTiming(-PERIODE, { duration: 620, easing: Easing.linear }), -1));
    return () => {
      cancelAnimation(x);
      x.set(0);
    };
  }, [encours, reduced, x]);
  const h = insets.top + SEUIL + 40;
  const style = useAnimatedStyle(() => ({ opacity: tire.value > 1 ? 1 : 0, transform: [{ translateY: reduced ? 0 : tire.value * (1 + insets.top / SEUIL) - h }] }));
  const glisse = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const crete = (y: number, a: number) => {
    let d = `M0 0V${y}`;
    for (let k = 0; k * PERIODE < width + PERIODE * 2; k++) d += `q${PERIODE / 4} ${a} ${PERIODE / 2} 0t${PERIODE / 2} 0`;
    return `${d}V0Z`;
  };
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: h, overflow: 'hidden' }, style]}>
      <Animated.View style={glisse}>
        <Svg width={width + PERIODE * 2} height={h}>
          <Path d={crete(h - 13, 16)} fill={c.sun} />
          <Path d={crete(h - 24, 16)} fill={c.primary} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
