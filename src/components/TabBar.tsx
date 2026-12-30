import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { Couture } from './ui/Couture';
import { FONTS, Text } from './ui/Text';

const TABS: Record<string, { label: string; icon: IconName }> = {
  itineraire: { label: 'Itinéraire', icon: 'route' },
  idees: { label: 'Idées', icon: 'bulb' },
  budget: { label: 'Budget', icon: 'wallet' },
  preparatifs: { label: 'Préparatifs', icon: 'bag' },
  astuces: { label: 'Astuces', icon: 'speech' },
};

/** Barre d'onglets : une bande de tissu cousue en bas de l'écran. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, 6) }}>
      <Couture />
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 6 }}>
        {state.routes.map((route, index) => {
          const meta = TABS[route.name] ?? { label: route.name, icon: 'route' as IconName };
          const on = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              aria-selected={on}
              onPress={() => {
                if (on) return;
                tick();
                navigateToTab(route.key);
              }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 54 }}>
              <View style={{ width: 54, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.primary : 'transparent' }}>
                <Icon name={meta.icon} color={on ? c.onPrimary : c.textMuted} size={22} />
              </View>
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ color: on ? c.primary : c.textMuted, fontFamily: on ? FONTS.bold : FONTS.medium, fontSize: 14, lineHeight: 18 }}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
