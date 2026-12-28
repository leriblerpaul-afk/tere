import { uuid5 } from '@/lib/uuid5';

import type { LocalStore } from './local';

/** Une page par personne et par jour, avec le même identifiant partout : jamais de doublon. */
export const pageId = (tripId: string, userId: string, day: string) => uuid5(tripId, 'tere', `journal/${userId}/${day}`);

const minuteurs = new Map<string, ReturnType<typeof setTimeout>>();

/** Enregistre pendant l'écriture, sans bouton. Le minuteur survit à la fermeture de l'écran. */
export function ecrire(store: LocalStore, p: { tripId: string; userId: string; day: string; text: string }, tout_de_suite = false): void {
  const id = pageId(p.tripId, p.userId, p.day);
  clearTimeout(minuteurs.get(id));
  const save = () => {
    minuteurs.delete(id);
    void store.save('tere_journal', [{ id, trip_id: p.tripId, user_id: p.userId, day: p.day, text: p.text.slice(0, 5000), deleted_at: null }]);
  };
  if (tout_de_suite) save();
  else minuteurs.set(id, setTimeout(save, 500));
}
