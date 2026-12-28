import { createContext, useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const Avancee = createContext<SharedValue<number> | null>(null);

/** Étape tout juste ajoutée : le tissu se pose sur le fil, puis son motif vient s'y découper. */
export function Pose({ nouvelle, onPlace, onEnd, children }: { nouvelle: boolean; onPlace: (y: number) => void; onEnd: () => void; children: ReactNode }) {
  return nouvelle ? (
    <Joue onPlace={onPlace} onEnd={onEnd}>
      {children}
    </Joue>
  ) : (
    children
  );
}

function Joue({ onPlace, onEnd, children }: { onPlace: (y: number) => void; onEnd: () => void; children: ReactNode }) {
  const reduced = useReducedMotion();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const v = useSharedValue(0);
  const fin = useRef(onEnd);
  const place = useRef(onPlace);
  useEffect(() => {
    const fini = () => fin.current();
    v.set(
      withDelay(
        reduced ? 0 : 160,
        withTiming(1, { duration: reduced ? 250 : 900, easing: Easing.linear }, (ok) => {
          if (ok) scheduleOnRN(fini);
        }),
      ),
    );
  }, [reduced, v]);
  useEffect(() => {
    // Le temps que la fenêtre de choix se referme : avant, la position mesurée est fausse.
    const t = setTimeout(() => ref.current?.measureInWindow((_x, y) => place.current(y)), 120);
    return () => clearTimeout(t);
  }, []);
  const style = useAnimatedStyle(() => {
    const t = reduced ? v.value : Math.min(1, v.value / 0.4);
    return { opacity: t, transform: reduced ? [] : [{ translateY: -26 * (1 - t) * (1 - t) }] };
  });
  return (
    <Avancee.Provider value={reduced ? null : v}>
      <View ref={ref}>
        <Animated.View style={style}>{children}</Animated.View>
      </View>
    </Avancee.Provider>
  );
}

/** Entoure un motif : immobile d'habitude, il tourne et se pose quand son étape vient d'être ajoutée. */
export function Decoupe({ children }: { children: ReactNode }) {
  const v = useContext(Avancee);
  return v ? <Tourne v={v}>{children}</Tourne> : children;
}

function Tourne({ v, children }: { v: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (v.value - 0.25) / 0.75));
    const e = 1 - (1 - t) ** 3;
    return { opacity: Math.min(1, t * 4), transform: [{ scale: 0.2 + 0.8 * e }, { rotate: `${-95 * (1 - e)}deg` }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}
