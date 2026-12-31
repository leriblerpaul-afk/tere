import { supabase } from '@/lib/supabase';
import { uuid5 } from '@/lib/uuid5';

import { nowIso, type LocalStore } from './local';

/** Une ligne par journée, même identifiant sur les deux téléphones. */
export const publicationId = (tripId: string, day: string) => uuid5(tripId, 'tere', `publie/${day}`);

/** Montre une journée aux proches, ou la retire. Part au retour du réseau, comme le reste. */
export const publier = (store: LocalStore, tripId: string, day: string, on: boolean) =>
  store.save('tere_published', [{ id: publicationId(tripId, day), trip_id: tripId, day, deleted_at: on ? null : nowIso() }]);

export interface Proche {
  id: string;
  name: string;
  blocked: boolean;
  created_at: string;
}
export interface Reaction {
  id: string;
  day: string;
  text: string;
  created_at: string;
  follower_id: string | null;
  user_id: string | null;
}
export interface Proches {
  token: string | null;
  /** Faux tant que la dernière version de tere.sql n'a pas été lancée. */
  aJour: boolean;
  /** L'itinéraire prévu est montré. Null tant que tere.sql n'a pas été relancé. */
  programme: boolean | null;
  proches: Proche[];
  commentaires: Reaction[];
  jaime: { day: string; follower_id: string }[];
}

const verifier = <T,>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data as T;
};

/** Lien, proches et réactions : lus en ligne seulement, rien n'est gardé sur le téléphone. */
export async function lireProches(day?: string): Promise<Proches> {
  const commentaires = supabase.from('tere_follow_comments').select('id, day, text, created_at, follower_id, user_id');
  const jaime = supabase.from('tere_follow_likes').select('day, follower_id');
  const [l, p, c, j, u] = await Promise.all([
    supabase.from('tere_follow_links').select('*'),
    supabase.from('tere_followers').select('id, name, blocked, created_at').order('created_at'),
    (day ? commentaires.eq('day', day) : commentaires).order('created_at', { ascending: false }).limit(200),
    day ? jaime.eq('day', day) : jaime,
    supabase.from('tere_follow_urls').select('id').limit(1),
  ]);
  const lien = verifier(l as { data: { token: string; programme?: boolean }[]; error: null })[0];
  return { token: lien?.token ?? null, aJour: !u.error, programme: lien?.programme ?? null, proches: verifier(p) as Proche[], commentaires: verifier(c) as Reaction[], jaime: verifier(j) as Proches['jaime'] };
}

/** Crée le lien ou le remplace ; l'ancien s'arrête aussitôt. */
export const nouveauLien = async () => verifier(await supabase.rpc('tere_follow_renew')) as string;
export const couperLien = async (token: string) => void verifier(await supabase.from('tere_follow_links').delete().eq('token', token));
export const montrerProgramme = async (token: string, programme: boolean) => void verifier(await supabase.from('tere_follow_links').update({ programme }).eq('token', token));
export const bloquer = async (id: string, blocked: boolean) => void verifier(await supabase.from('tere_followers').update({ blocked }).eq('id', id));
export const supprimerCommentaire = async (id: string) => void verifier(await supabase.from('tere_follow_comments').delete().eq('id', id));
export const repondre = async (couple: string, user: string, day: string, text: string) => void verifier(await supabase.from('tere_follow_comments').insert({ couple_id: couple, user_id: user, day, text }));
