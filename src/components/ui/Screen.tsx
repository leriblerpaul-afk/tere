import { router, type Href } from 'expo-router';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type RefreshControlProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { SyncBadge } from '@/components/SyncBadge';
import { useAuth } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

import { IconButton } from './Button';
import { Text } from './Text';

/** Largeur de lecture sur tablette et ordinateur. */
const MAX_WIDTH = 720;

/** Avatar en haut à droite : documents, infos, mots du voyage, réglages. */
export function MenuButton({ ring }: { ring?: string }) {
  const { profile } = useAuth();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Documents, infos pratiques, mots du voyage et réglages"
      onPress={() => router.push('/menu')}
      hitSlop={6}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, borderRadius: 24, borderWidth: ring ? 2 : 0, borderColor: ring })}>
      <Avatar name={profile?.display_name} url={profile?.avatar_url} size={44} />
    </Pressable>
  );
}

interface TabScreenProps {
  title: string;
  children: ReactNode;
  /** Bouton d'action à gauche de l'avatar. */
  action?: ReactNode;
  footer?: ReactNode;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

/** Écran d'onglet : grand titre, avatar, contenu défilant. */
export function TabScreen({ title, children, action, footer, refreshControl, scrollRef }: TabScreenProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        ref={scrollRef}
        refreshControl={refreshControl}
        contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxl * 2, paddingHorizontal: spacing.lg, gap: spacing.xl, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
              {title}
            </Text>
            <SyncBadge />
          </View>
          {action}
          <MenuButton />
        </View>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

interface SubScreenProps {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Où aller si l'écran a été ouvert directement (lien, rechargement). */
  fallback?: Href;
  /** Fenêtre à fermer plutôt qu'écran à quitter. */
  modal?: boolean;
  contentStyle?: ViewStyle;
  scroll?: boolean;
}

export function goBack(fallback: Href = '/itineraire') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

/** Écran secondaire ou formulaire, avec retour et pied fixe. */
export function SubScreen({ title, right, children, footer, fallback, modal, contentStyle, scroll = true }: SubScreenProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const inner: ViewStyle = { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' };
  // Android affiche les fenêtres en plein écran : la marge haute reste nécessaire.
  const top = modal && Platform.OS === 'ios' ? spacing.sm : insets.top + spacing.sm;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingTop: top, paddingHorizontal: spacing.sm, paddingBottom: spacing.xs, ...inner }}>
        <IconButton icon={modal ? 'close' : 'chevron-left'} label={modal ? 'Fermer' : 'Retour'} onPress={() => goBack(fallback)} />
        <Text variant="heading" style={{ flex: 1 }} numberOfLines={2} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[{ padding: spacing.lg, gap: spacing.xl, paddingBottom: (footer ? spacing.xl : insets.bottom + spacing.xxl), ...inner }, contentStyle]}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingHorizontal: spacing.lg }, inner, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: insets.bottom + spacing.md, gap: spacing.sm, ...inner }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}
