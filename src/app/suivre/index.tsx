import { Redirect } from 'expo-router';

import { SansLien } from '@/components/suivre/SansLien';
import { lienGarde } from '@/data/suivre';

/** Ouverture depuis l'icône : on reprend le dernier lien suivi sur ce téléphone. */
export default function SuivreIndex() {
  const token = lienGarde();
  return token ? <Redirect href={{ pathname: '/suivre/[token]', params: { token } }} /> : <SansLien />;
}
