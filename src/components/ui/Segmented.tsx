import { Pressable, View } from 'react-native';

import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/themes';

import { Text } from './Text';

interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Bascule entre deux ou trois vues. */
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: radius.pill, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              if (!on) tick();
              onChange(o.value);
            }}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingHorizontal: 12, backgroundColor: on ? c.primary : 'transparent' }}>
            <Text variant="label" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontSize: 16, color: on ? c.onPrimary : c.text }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
