import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { SignOutButton } from '@/components/SignOutButton';
import { TripDatesForm, type DatesDraft } from '@/components/TripDatesForm';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreenPlain } from '@/components/ui/Plain';
import { Text } from '@/components/ui/Text';
import { useData, useSyncState } from '@/data/DataProvider';
import { createTrip, datesProblem } from '@/data/tripActions';
import { useTripData } from '@/data/TripProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';

/**
 * Premier lancement : les dates du voyage. Elles se saisissent ici, une fois pour vous deux,
 * et ne figurent jamais dans le code (le dépôt est public).
 */
export default function BienvenueScreen() {
  const c = useColors();
  const { store, syncNow } = useData();
  const { missing } = useTripData();
  const { status, lastError } = useSyncState();
  const { profile, partner } = useAuth();
  const [dates, setDates] = useState<DatesDraft>({ leave_on: null, start_on: null, end_on: null, home_on: null });
  const [error, setError] = useState<string | null>(null);

  if (!missing) {
    const stuck = status === 'offline' || status === 'error';
    const notInstalled = /tere_|schema cache|does not exist/i.test(lastError ?? '');
    return (
      <SubScreenPlain title={stuck ? 'Voyage introuvable pour l’instant' : 'On cherche votre voyage'} footer={<SignOutButton />}>
        {stuck ? (
          <>
            <Text>
              {notInstalled
                ? 'Les tables de Tere ne sont pas encore installées dans Supabase : exécute supabase/tere.sql (voir docs/MISE-EN-ROUTE.md).'
                : 'Il faut du réseau la toute première fois. Ensuite, tout marche hors ligne.'}
            </Text>
            <Button title="Réessayer" onPress={syncNow} />
          </>
        ) : (
          <View style={{ paddingVertical: 40 }}>
            <ActivityIndicator color={c.primary} size="large" />
          </View>
        )}
      </SubScreenPlain>
    );
  }

  async function start() {
    const problem = datesProblem(dates);
    setError(problem);
    if (problem) return;
    await createTrip(store, { ...dates, start_on: dates.start_on!, end_on: dates.end_on! });
  }

  return (
    <SubScreenPlain title={`Maeva${profile?.display_name ? `, ${profile.display_name}` : ''} !`} footer={<SignOutButton />}>
      <EmptyState title="Quand partez-vous ?" message={partner?.display_name ? `${partner.display_name} verra les mêmes dates sur son téléphone.` : 'Ta moitié verra les mêmes dates sur son téléphone.'} motif="hibiscus" />
      <TripDatesForm value={dates} onChange={setDates} />
      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button title="Commencer le voyage" onPress={start} />
    </SubScreenPlain>
  );
}
