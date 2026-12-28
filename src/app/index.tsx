import { Redirect } from 'expo-router';

import { useTripData } from '@/data/TripProvider';
import { useAuth } from '@/providers/AuthProvider';

export default function Index() {
  const { userId, profile } = useAuth();
  const { trip } = useTripData();
  if (!userId) return <Redirect href="/connexion" />;
  if (!profile?.couple_id) return <Redirect href="/couple" />;
  if (!trip) return <Redirect href="/bienvenue" />;
  return <Redirect href="/itineraire" />;
}
