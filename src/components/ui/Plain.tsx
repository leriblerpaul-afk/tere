import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

import { Text } from './Text';

/** Écran d'accueil sans retour (connexion, espace, premier voyage). */
export function SubScreenPlain({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl, paddingHorizontal: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {children}
      {footer ? <View style={{ marginTop: 'auto' }}>{footer}</View> : null}
    </ScrollView>
  );
}
