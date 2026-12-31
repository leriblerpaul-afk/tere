import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Attente } from '@/components/Attente';
import { Ouverture } from '@/components/Ouverture';
import { AdressesProches } from '@/components/suivre/AdressesProches';
import { DataProvider } from '@/data/DataProvider';
import { TripProvider, useTripData } from '@/data/TripProvider';
import { AlertHost } from '@/lib/alert';
import { noterEtape } from '@/lib/demarrage';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

export { ErrorBoundary } from '@/components/ErrorScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { theme } = useTheme();
  const { userId, loading, profile } = useAuth();
  const { trip, loaded } = useTripData();
  const signedIn = !!userId;
  const hasCouple = !!profile?.couple_id;
  const waiting = loading || !loaded;

  useEffect(() => {
    if (waiting) return;
    noterEtape(null);
    SplashScreen.hideAsync().catch(() => {});
  }, [waiting]);

  if (waiting) return <Attente etape={loading ? 'compte' : 'voyage'} />;

  const modal = { presentation: 'modal' as const };
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="connexion" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !hasCouple}>
          <Stack.Screen name="couple" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && hasCouple && !trip}>
          <Stack.Screen name="bienvenue" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && hasCouple && !!trip}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="menu" options={modal} />
          <Stack.Screen name="reglages" />
          <Stack.Screen name="etape/nouvelle" options={modal} />
          <Stack.Screen name="etape/ordre" options={{ ...modal, gestureEnabled: false }} />
          <Stack.Screen name="etape/[id]/index" />
          <Stack.Screen name="etape/[id]/modifier" options={modal} />
          <Stack.Screen name="element/[id]/placer" options={modal} />
          <Stack.Screen name="tache/nouvelle" options={modal} />
          <Stack.Screen name="tache/[id]" options={modal} />
          <Stack.Screen name="infos" />
          <Stack.Screen name="documents" />
          <Stack.Screen name="pret" />
          <Stack.Screen name="explorer" />
          <Stack.Screen name="souvenirs" />
          <Stack.Screen name="livre" />
          <Stack.Screen name="chiffres" />
          <Stack.Screen name="reves" />
          <Stack.Screen name="jour/[day]" />
          <Stack.Screen name="proches" />
          <Stack.Screen name="mots" />
          <Stack.Screen name="photo-libre" options={modal} />
          <Stack.Screen name="depenses" />
          <Stack.Screen name="depense/nouvelle" options={modal} />
          <Stack.Screen name="depense/[id]" options={modal} />
          <Stack.Screen name="convertisseur" options={modal} />
          <Stack.Screen name="budget-vise" options={modal} />
          <Stack.Screen name="importer" options={modal} />
          <Stack.Screen name="favoris" options={modal} />
          <Stack.Screen name="element/nouveau" options={modal} />
          <Stack.Screen name="element/[id]/index" />
          <Stack.Screen name="element/[id]/modifier" options={modal} />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
      </Stack>
      {signedIn && hasCouple && trip ? <Ouverture /> : null}
      {signedIn && hasCouple && trip ? <AdressesProches /> : null}
      <AlertHost />
    </>
  );
}

/** Les proches : ni compte, ni base locale, ni voyage chargé. Rien de privé n'arrive jusqu'à leur téléphone. */
function PageProches() {
  const { theme } = useTheme();
  useEffect(() => {
    noterEtape(null);
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} />
      <AlertHost />
    </>
  );
}

export default function RootLayout() {
  const proches = usePathname().startsWith('/suivre');
  const [fonts, fontError] = useFonts({
    'TereTitre-ExtraBold': require('../../assets/fonts/TereTitre-ExtraBold.ttf'),
    'TereTitre-SemiBold': require('../../assets/fonts/TereTitre-SemiBold.ttf'),
    'TereTexte-Regular': require('../../assets/fonts/TereTexte-Regular.ttf'),
    'TereTexte-Medium': require('../../assets/fonts/TereTexte-Medium.ttf'),
    'TereTexte-Bold': require('../../assets/fonts/TereTexte-Bold.ttf'),
    'TereTexte-ExtraBold': require('../../assets/fonts/TereTexte-ExtraBold.ttf'),
  });
  // Une police qui ne répond pas ne doit jamais laisser l'écran vide : on continue avec celle du téléphone.
  const [tard, setTard] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTard(true), 3000);
    return () => clearTimeout(t);
  }, []);
  if (!fonts && !fontError && !tard) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider {...(proches ? { cle: 'suivre.theme', defaut: 'lagon' as const } : {})}>
          {proches ? (
            <PageProches />
          ) : (
            <AuthProvider>
              <DataProvider>
                <TripProvider>
                  <RootStack />
                </TripProvider>
              </DataProvider>
            </AuthProvider>
          )}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
