import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { Icon } from './Icon';
import { IconButton } from './ui/Button';

interface Props<T> {
  items: T[];
  keyOf: (t: T) => string;
  nameOf: (t: T) => string;
  onChange: (items: T[]) => void;
  render: (t: T) => ReactNode;
  rowHeight: number;
}

/** Liste à réordonner : par la poignée au doigt, ou avec les flèches (lecteurs d'écran, gants, ponton qui bouge). */
export function SortableList<T>({ items, keyOf, nameOf, onChange, render, rowHeight }: Props<T>) {
  const from = useSharedValue(-1);
  const dy = useSharedValue(0);
  const move = (a: number, b: number) => {
    if (a === b || b < 0 || b >= items.length) return;
    const next = [...items];
    next.splice(b, 0, next.splice(a, 1)[0]);
    tick();
    onChange(next);
  };
  return (
    <View>
      {items.map((t, i) => (
        <SortableRow key={keyOf(t)} index={i} count={items.length} name={nameOf(t)} from={from} dy={dy} height={rowHeight} onMove={move}>
          {render(t)}
        </SortableRow>
      ))}
    </View>
  );
}

function SortableRow({ index, count, name, from, dy, height, onMove, children }: { index: number; count: number; name: string; from: SharedValue<number>; dy: SharedValue<number>; height: number; onMove: (a: number, b: number) => void; children: ReactNode }) {
  const c = useColors();
  const pan = Gesture.Pan()
    .activeOffsetY([-4, 4])
    .onStart(() => {
      from.set(index);
      dy.set(0);
    })
    .onUpdate((e) => {
      dy.set(e.translationY);
    })
    .onEnd(() => {
      const to = Math.max(0, Math.min(count - 1, index + Math.round(dy.value / height)));
      scheduleOnRN(onMove, index, to);
    })
    .onFinalize(() => {
      from.set(-1);
      dy.set(0);
    });
  const style = useAnimatedStyle(() => {
    if (from.value < 0) return { transform: [{ translateY: 0 }], zIndex: 0 };
    if (from.value === index) return { transform: [{ translateY: dy.value }], zIndex: 2 };
    const to = from.value + Math.round(dy.value / height);
    const shift = from.value < index && index <= to ? -height : to <= index && index < from.value ? height : 0;
    return { transform: [{ translateY: withTiming(shift, { duration: 140 }) }], zIndex: 0 };
  });
  return (
    <Animated.View style={[{ height, paddingVertical: 4 }, style]}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
        <View style={{ flex: 1, alignSelf: 'stretch' }}>{children}</View>
        <IconButton icon="up" size={20} label={`Monter ${name}`} disabled={index === 0} onPress={() => onMove(index, index - 1)} style={{ width: 44 }} />
        <IconButton icon="down" size={20} label={`Descendre ${name}`} disabled={index === count - 1} onPress={() => onMove(index, index + 1)} style={{ width: 44 }} />
        <GestureDetector gesture={pan}>
          <View accessible={false} style={{ width: 48, height: '100%', alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs, ...({ touchAction: 'none', cursor: 'grab' } as object) }}>
            <Icon name="drag" color={c.textMuted} />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}
