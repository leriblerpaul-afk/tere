import { createClient } from '@supabase/supabase-js';

import type { FilProches } from '@/domain/suivre';
import { isSupabaseConfigured, SUPABASE_KEY, SUPABASE_URL } from '@/lib/env';
import { Storage } from '@/lib/kv';

/**
 * Côté proches : aucun compte, aucune base locale, seulement les fonctions `tere_follow_*`.
 * Un client à part, pour ne jamais emprunter la session de quelqu'un connecté à Tere dans le même navigateur.
 */
const anonyme = createClient(isSupabaseConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co', isSupabaseConfigured ? SUPABASE_KEY : 'placeholder-anon-key-not-configured', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'tere-suivre' },
});

const LIEN = 'suivre.lien';
const secretDe = (token: string) => `suivre.secret.${token}`;
const filDe = (token: string) => `suivre.fil.${token}`;

export const lienGarde = (): string | null => Storage.getItemSync(LIEN);
export const secretGarde = (token: string): string | null => Storage.getItemSync(secretDe(token));

/**
 * iPhone : l'icône de l'écran d'accueil a sa propre mémoire, mais elle garde l'adresse de la page.
 * On y glisse donc de quoi reconnaître la personne. Seule l'app installée s'en sert : une adresse
 * recopiée à quelqu'un d'autre dans son navigateur est ignorée puis nettoyée.
 */
export function reconnaitre(token: string): void {
  if (typeof window === 'undefined' || !window.history || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  const url = new URL(window.location.href);
  const recu = url.searchParams.get('moi');
  const installee = (navigator as { standalone?: boolean }).standalone === true;
  if (installee && recu && !secretGarde(token)) garder(secretDe(token), recu);
  const mien = secretGarde(token);
  if (recu === mien) return;
  if (mien) url.searchParams.set('moi', mien);
  else url.searchParams.delete('moi');
  window.history.replaceState(window.history.state, '', url);
}

function garder(cle: string, valeur: string) {
  try {
    Storage.setItemSync(cle, valeur);
  } catch {
    // stockage plein ou refusé : la page marche quand même, sans mémoire
  }
}

export function filGarde(token: string): FilProches | null {
  try {
    return JSON.parse(Storage.getItemSync(filDe(token)) ?? 'null') as FilProches | null;
  } catch {
    return null;
  }
}

async function appeler<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await anonyme.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Le fil à jour, ou null si le lien n'existe plus. Lève une erreur sans réseau. */
export async function lireFil(token: string): Promise<FilProches | null> {
  const fil = await appeler<FilProches | null>('tere_follow_feed', { p_token: token, p_secret: secretGarde(token) });
  if (fil) {
    garder(LIEN, token);
    garder(filDe(token), JSON.stringify(fil));
  } else Storage.removeItemSync(filDe(token));
  return fil;
}

export async function sePresenter(token: string, name: string): Promise<void> {
  garder(secretDe(token), await appeler<string>('tere_follow_join', { p_token: token, p_name: name }));
  reconnaitre(token);
}
export const aimer = (token: string, day: string, on: boolean) => appeler('tere_follow_like', { p_token: token, p_secret: secretGarde(token), p_day: day, p_on: on });
export const commenter = (token: string, day: string, text: string) => appeler('tere_follow_comment', { p_token: token, p_secret: secretGarde(token), p_day: day, p_text: text });
export const retirer = (token: string, id: string) => appeler('tere_follow_uncomment', { p_token: token, p_secret: secretGarde(token), p_id: id });
