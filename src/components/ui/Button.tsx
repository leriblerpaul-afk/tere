import { ActivityIndicator, Pressable, type PressableProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/Icon';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { Text } from './Text';

type Kind = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  kind?: Kind;
  loading?: boolean;
  icon?: IconName;
  style?: ViewStyle;
  small?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Bouton plein, à plat, qui s'enfonce légèrement au toucher. */
export function Button({ title, kind = 'primary', loading, icon, style, small, disabled, onPress, ...rest }: ButtonProps) {
  const c = useColors();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const p = {
    primary: { bg: c.primary, fg: c.onPrimary },
    accent: { bg: c.accent, fg: c.onAccent },
    secondary: { bg: c.surfaceAlt, fg: c.text },
    ghost: { bg: 'transparent', fg: c.primary },
    danger: { bg: c.danger, fg: c.onDanger },
  }[kind];

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPressIn={() => scale.set(withTiming(0.97, { duration: 80 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 140 }))}
      onPress={(e) => {
        tick();
        onPress?.(e);
      }}
      {...rest}
      style={[
        {
          minHeight: small ? 44 : 52,
          paddingHorizontal: small ? spacing.lg : spacing.xl,
          paddingVertical: spacing.sm,
          borderRadius: radius.pill,
          backgroundColor: p.bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.5 : 1,
        },
        animated,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={p.fg} size={small ? 19 : 21} /> : null}
          <Text variant="label" style={{ color: p.fg, flexShrink: 1, textAlign: 'center' }}>
            {title}
          </Text>
        </>
      )}
    </AnimatedPressable>
  );
}

/** Bouton rond avec une icône seule : toujours 44 px au moins, toujours un libellé. */
export function IconButton({ icon, label, onPress, color, bg, size = 24, disabled, style }: { icon: IconName; label: string; onPress: () => void; color?: string; bg?: string; size?: number; disabled?: boolean; style?: ViewStyle }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? 'transparent', opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }, style]}>
      <Icon name={icon} color={color ?? c.text} size={size} />
    </Pressable>
  );
}
