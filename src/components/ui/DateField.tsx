import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { hour, longDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { Button } from './Button';
import { Text } from './Text';

export interface PickerProps {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  /** Affiche un bouton pour vider le champ. */
  clearable?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
// Le sélecteur du téléphone parle en Date : on n'en garde que ce qui est affiché.
const toDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
const fromDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function Field({ mode, label, value, onChange, clearable, min, max, placeholder, text }: PickerProps & { mode: 'date' | 'time'; text: string | null }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const date = () => {
    if (mode === 'date') return toDate(value ?? min ?? fromDate(new Date()));
    const d = new Date(2028, 0, 1, 9, 0);
    if (value) d.setHours(Number(value.slice(0, 2)), Number(value.slice(3, 5)));
    return d;
  };
  const read = (d: Date) => (mode === 'date' ? fromDate(d) : `${pad(d.getHours())}:${pad(d.getMinutes())}`);
  const bounds = { minimumDate: min && mode === 'date' ? toDate(min) : undefined, maximumDate: max && mode === 'date' ? toDate(max) : undefined };

  return (
    <View style={{ gap: spacing.xs, flex: 1 }}>
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} : ${text ?? placeholder ?? 'à choisir'}`}
        onPress={() => {
          if (Platform.OS !== 'android') return setOpen((o) => !o);
          DateTimePickerAndroid.open({ value: date(), mode, is24Hour: true, firstDayOfWeek: 1, ...bounds, onChange: (e, d) => e.type === 'set' && d && onChange(read(d)) });
        }}
        style={{ minHeight: 52, borderRadius: radius.md, backgroundColor: c.surfaceAlt, paddingHorizontal: spacing.md + 2, justifyContent: 'center' }}>
        <Text tone={text ? 'default' : 'muted'}>{text ?? placeholder ?? 'Choisir'}</Text>
      </Pressable>
      {open ? <DateTimePicker value={date()} mode={mode} display="spinner" locale="fr-FR" themeVariant={theme.dark ? 'dark' : 'light'} {...bounds} onChange={(_e, d) => d && onChange(read(d))} /> : null}
      {clearable && value ? <Button small kind="ghost" title="Effacer" onPress={() => onChange(null)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} /> : null}
    </View>
  );
}

export const DateField = (p: PickerProps) => <Field {...p} mode="date" text={p.value ? longDate(p.value, true) : null} />;
export const TimeField = (p: PickerProps) => <Field {...p} mode="time" text={p.value ? hour(p.value) : null} />;
