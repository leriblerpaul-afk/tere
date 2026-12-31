import { supabase } from '@/lib/supabase';

import type { TripFile } from './files';

const JOUR = 86_400;
const DUREE = 90 * JOUR;
const RENOUVELER = 60 * JOUR;
const DEBUT = '/object/sign/tere/';

/**
 * Signe une adresse pour chaque fichier publié qui n'en a pas, ou dont l'adresse expire bientôt.
 * Faux si tout n'a pas pu l'être (hors ligne, tere.sql pas relancé) : à retenter plus tard.
 */
export async function signerPourLesProches(couple: string, fichiers: Pick<TripFile, 'id' | 'storage_path'>[]): Promise<boolean> {
  if (!fichiers.length) return true;
  const { data: deja, error } = await supabase.from('tere_follow_urls').select('id, expires_at');
  if (error) return false;
  const limite = Date.now() + RENOUVELER * 1000;
  const bons = new Set((deja as { id: string; expires_at: string }[]).filter((d) => Date.parse(d.expires_at) > limite).map((d) => d.id));
  const manquants = fichiers.filter((f) => !bons.has(f.id));
  if (!manquants.length) return true;
  const { data: signees, error: refus } = await supabase.storage.from('tere').createSignedUrls(manquants.map((f) => f.storage_path), DUREE);
  if (refus || !signees) return false;
  const lignes = manquants.flatMap((f) => {
    const s = signees.find((x) => x.path === f.storage_path);
    const n = s?.signedUrl?.indexOf(DEBUT) ?? -1;
    return n >= 0 ? [{ id: f.id, couple_id: couple, url: s!.signedUrl!.slice(n) }] : [];
  });
  if (!lignes.length) return false;
  const { error: raté } = await supabase.from('tere_follow_urls').upsert(lignes);
  return !raté && lignes.length === manquants.length;
}
