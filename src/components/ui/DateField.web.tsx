import { createElement } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import type { PickerProps } from './DateField';
import { FONTS, Text } from './Text';

/** Version web : le champ du navigateur ouvre le sélecteur natif de l'iPhone. */
function Field({ mode, label, value, onChange, min, max }: PickerProps & { mode: 'date' | 'time' }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={{ gap: spacing.xs, flex: 1, minWidth: 0 }}>
      <Text variant="label">{label}</Text>
      {createElement('input', {
        type: mode,
        'aria-label': label,
        value: value ?? '',
        min,
        max,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value || null),
        style: {
          boxSizing: 'border-box',
          width: '100%',
          minWidth: 0,
          minHeight: 52,
          padding: `0 ${spacing.md + 2}px`,
          borderRadius: radius.md,
          border: 'none',
          background: c.surfaceAlt,
          color: c.text,
          fontFamily: FONTS.regular,
          fontSize: 18,
          appearance: 'none',
          WebkitAppearance: 'none',
          textAlign: 'left',
          colorScheme: theme.dark ? 'dark' : 'light',
        },
      })}
    </View>
  );
}

export const DateField = (p: PickerProps) => <Field {...p} mode="date" />;
export const TimeField = (p: PickerProps) => <Field {...p} mode="time" />;
