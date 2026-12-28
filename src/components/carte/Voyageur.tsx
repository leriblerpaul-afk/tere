import { useEffect } from 'react';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { Pt } from '@/domain/carte';

const TAILLE = 40;

/** Une pirogue à balancier (vaʻa) suit le trajet, un petit avion prend sa place pour les vols. */
export function Voyageur({ lignes, fond, encre, onEnd }: { lignes: { pts: Pt[]; mode: 'avion' | 'bateau' | 'inconnu' }[]; fond: string; encre: string; onEnd: () => void }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  const xs: number[] = [];
  const ys: number[] = [];
  const caps: number[] = [];
  const vols: number[] = [];
  for (const l of lignes)
    l.pts.forEach((p, i) => {
      const a = l.pts[Math.max(0, i - 1)];
      const b = l.pts[Math.min(l.pts.length - 1, i + 1)];
      xs.push(p.x);
      ys.push(p.y);
      // Cap continu : jamais de tour complet entre deux points.
      let cap = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const avant = caps.at(-1);
      if (avant !== undefined) while (cap - avant > 180) cap -= 360;
      if (avant !== undefined) while (cap - avant < -180) cap += 360;
      caps.push(cap);
      vols.push(l.mode === 'avion' ? 1 : 0);
    });
  const n = xs.length;
  useEffect(() => {
    if (n < 2 || reduced) {
      onEnd();
      return;
    }
    t.set(
      withTiming(1, { duration: Math.min(6500, 1300 * lignes.length + 700), easing: Easing.inOut(Easing.quad) }, (fini) => {
        'worklet';
        if (fini) scheduleOnRN(onEnd);
      }),
    );
    // Une seule traversée par montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const steps = xs.map((_, i) => i / Math.max(1, n - 1));
  const corps = useAnimatedStyle(() => {
    if (n < 2) return { opacity: 0 };
    const cap = interpolate(t.value, steps, caps);
    return {
      opacity: Math.min(1, t.value * 20, (1 - t.value) * 20),
      transform: [{ translateX: interpolate(t.value, steps, xs) - TAILLE / 2 }, { translateY: interpolate(t.value, steps, ys) - TAILLE / 2 }, { rotate: `${cap}deg` }],
    };
  });
  const enVol = (v: number) => {
    'worklet';
    return vols[Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))))];
  };
  const avion = useAnimatedStyle(() => ({ opacity: enVol(t.value) }));
  const vaa = useAnimatedStyle(() => ({ opacity: 1 - enVol(t.value) }));
  const plein = { position: 'absolute' as const, left: 0, top: 0 };
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: TAILLE, height: TAILLE }, corps]}>
      <Animated.View style={[plein, vaa]}>
        <Svg width={TAILLE} height={TAILLE} viewBox="-20 -20 40 40">
          {/* Vue de dessus, cap vers la droite : coque effilée, deux bras, balancier. */}
          <Path d="M-18-3Q0-9 18-3Q0 3-18-3Z" fill={fond} stroke={encre} strokeWidth={1.2} />
          <Path d="M-7-1V9M6-1V9" stroke={fond} strokeWidth={2} />
          <Path d="M-12 9Q0 6.500 12 9Q0 11.500-12 9Z" fill={fond} stroke={encre} strokeWidth={0.8} />
        </Svg>
      </Animated.View>
      <Animated.View style={[plein, avion]}>
        <Svg width={TAILLE} height={TAILLE} viewBox="-20 -20 40 40">
          <Path d="M17 0Q14-2.600 8-2.600L-2-14H-6L-1-2.600H-9L-13-7H-16L-13.500 0L-16 7H-13L-9 2.600H-1L-6 14H-2L8 2.600Q14 2.600 17 0Z" fill={fond} stroke={encre} strokeWidth={1.2} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
