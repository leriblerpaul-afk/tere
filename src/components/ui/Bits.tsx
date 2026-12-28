import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { IconButton } from './Button';
import { Couture } from './Couture';
import { Text } from './Text';

/** Titre de section, avec une action facultative à droite. */
export function Section({ title, right, children, style }: { title?: string; right?: ReactNode; children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ gap: spacing.sm }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 34 }}>
          <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
            {title}
          </Text>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Panneau de tissu uni. */
export function Panel({ children, style, color }: { children: ReactNode; style?: ViewStyle; color?: string }) {
  const c = useColors();
  return <View style={[{ backgroundColor: color ?? c.surfaceAlt, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm }, style]}>{children}</View>;
}

export interface RowProps {
  title: string;
  subtitle?: string | null;
  icon?: IconName;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  label?: string;
  muted?: boolean;
}

/** Ligne de liste, séparée de la suivante par une couture. */
export function Row({ title, subtitle, icon, left, right, onPress, last, label, muted }: RowProps) {
  const c = useColors();
  const body = (
    <>
      {left ?? (icon ? <Icon name={icon} color={c.primary} size={23} /> : null)}
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="label" tone={muted ? 'muted' : 'default'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" color={c.textMuted} size={18} /> : null)}
    </>
  );
  const style: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingVertical: spacing.sm + 2 };
  return (
    <View>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label ?? [title, subtitle].filter(Boolean).join(', ')} onPress={onPress} style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}>
          {body}
        </Pressable>
      ) : (
        <View style={style}>{body}</View>
      )}
      {last ? null : <Couture />}
    </View>
  );
}

/** Puces à choix unique (ou aucun, si `allowNone`). Défile en largeur si besoin. */
export function Chips<T extends string>({ options, value, onChange, label, wrap, allowNone }: { options: { value: T; label: string; emoji?: string }[]; value: T | null; onChange: (v: T | null) => void; label: string; wrap?: boolean; allowNone?: boolean }) {
  const c = useColors();
  const chips = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={o.value}
        accessibilityRole="radio"
        aria-checked={on}
        accessibilityLabel={o.label}
        onPress={() => {
          tick();
          onChange(on && allowNone ? null : o.value);
        }}
        style={{ minHeight: 44, paddingHorizontal: spacing.md + 2, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? c.primary : c.surfaceAlt }}>
        <Text variant="label" maxFontSizeMultiplier={1.4} style={{ color: on ? c.onPrimary : c.text, fontSize: 16 }}>
          {o.emoji ? `${o.emoji}  ` : ''}
          {o.label}
        </Text>
      </Pressable>
    );
  });
  if (wrap) {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {chips}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
      {chips}
    </ScrollView>
  );
}

/** − valeur + */
export function Stepper({ value, onChange, min = 0, max = 60, format, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; format: (n: number) => string; label: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }} accessibilityLabel={label}>
      <IconButton icon="minus" label={`${label} : moins`} bg={c.surfaceAlt} disabled={value <= min} onPress={() => onChange(value - 1)} />
      <Text variant="heading" center accessibilityLiveRegion="polite" style={{ minWidth: 96 }}>
        {format(value)}
      </Text>
      <IconButton icon="plus" label={`${label} : plus`} bg={c.surfaceAlt} disabled={value >= max} onPress={() => onChange(value + 1)} />
    </View>
  );
}

/** Réglage oui / non : toute la ligne se touche. */
export function SwitchRow({ title, subtitle, value, onChange, last }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      aria-checked={value}
      onPress={() => {
        tick();
        onChange(!value);
      }}>
      <Row
        title={title}
        subtitle={subtitle}
        last={last}
        right={
          <View style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: value ? c.primary : c.border, alignItems: value ? 'flex-end' : 'flex-start' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.surface }} />
          </View>
        }
      />
    </Pressable>
  );
}

/** Pastille de texte : statut, étiquette. */
export function Tag({ text, bg, fg }: { text: string; bg?: string; fg?: string }) {
  const c = useColors();
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.sm, backgroundColor: bg ?? c.surfaceAlt }}>
      <Text variant="caption" maxFontSizeMultiplier={1.4} style={{ color: fg ?? c.text, fontFamily: 'TereTexte-Bold', fontSize: 15 }}>
        {text}
      </Text>
    </View>
  );
}

/** Case à cocher seule (la ligne porte le libellé). */
export function Check({ on, color }: { on: boolean; color?: string }) {
  const c = useColors();
  const k = color ?? c.primary;
  return (
    <View style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: k, backgroundColor: on ? k : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Icon name="check" size={18} color={c.background} strokeWidth={3} /> : null}
    </View>
  );
}

export function openUrl(url: string) {
  if (/^(https?|tel|mailto|geo|maps):/i.test(url)) Linking.openURL(url).catch(() => {});
}

/** Lien vers une source ou un site. */
export function LinkText({ title, url }: { title: string; url: string }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${title}, ouvre le navigateur`} onPress={() => openUrl(url)} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text variant="caption" style={{ color: c.primary, textDecorationLine: 'underline' }}>
        {title}
      </Text>
    </Pressable>
  );
}
