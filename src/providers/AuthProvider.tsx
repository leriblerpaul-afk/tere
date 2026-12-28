import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { auPlus } from '@/lib/delai';
import { Storage } from '@/lib/kv';
import { supabase } from '@/lib/supabase';
import type { Couple, Profile } from '@/lib/types';

const CACHE_KEY = 'tere.account';
/** Au-delà, le serveur est considéré comme injoignable et l'écran suivant le dit. */
const REPONSE_MS = 9000;

interface AccountCache {
  profile: Profile | null;
  couple: Couple | null;
  partner: Profile | null;
}

interface AuthContextValue extends AccountCache {
  /** Personne connectée. Reste connue hors ligne, même quand le jeton a expiré. */
  userId: string | null;
  /** Vrai tant qu'on ne sait pas quel écran montrer. */
  loading: boolean;
  /** Vrai si le profil n'a pas pu être lu (première connexion sans réseau). */
  unreachable: boolean;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const EMPTY: AccountCache = { profile: null, couple: null, partner: null };

function readCache(): AccountCache {
  try {
    const raw = Storage.getItemSync(CACHE_KEY);
    if (raw) return JSON.parse(raw) as AccountCache;
  } catch {
    // cache illisible : on repart de zéro
  }
  return EMPTY;
}

function writeCache(value: AccountCache | null) {
  try {
    if (value) Storage.setItemSync(CACHE_KEY, JSON.stringify(value));
    else Storage.removeItemSync(CACHE_KEY);
  } catch {
    // stockage indisponible : sans conséquence
  }
}

/**
 * Session Supabase, profil, espace à deux et partenaire (les mêmes que dans Tandem).
 *
 * Dans un atoll sans réseau, le jeton expire au bout d'une heure et ne peut pas être renouvelé :
 * la session revient vide sans que personne se soit déconnecté. On garde donc le compte en cache,
 * et seul un vrai événement SIGNED_OUT ramène à l'écran de connexion.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<AccountCache>(readCache);
  const [refreshedFor, setRefreshedFor] = useState<string | null>(null);

  const userId = session?.user.id ?? account.profile?.id ?? null;
  const onlineId = session?.user.id ?? null;

  const refresh = useCallback(async () => {
    if (!onlineId) return;
    const lire = Promise.resolve(supabase.from('profiles').select('id, display_name, avatar_url, couple_id').eq('id', onlineId).maybeSingle<Profile>());
    const { data: profile, error } = await auPlus(lire, REPONSE_MS).catch(() => ({ data: null, error: true }));
    if (error) {
      setRefreshedFor(onlineId); // hors ligne : on garde le cache
      return;
    }
    let couple: Couple | null = null;
    let partner: Profile | null = null;
    if (profile?.couple_id) {
      const deux = Promise.all([
        supabase.from('couples').select('id, name, invite_code, created_by').eq('id', profile.couple_id).maybeSingle<Couple>(),
        supabase.from('profiles').select('id, display_name, avatar_url, couple_id').eq('couple_id', profile.couple_id).neq('id', onlineId).maybeSingle<Profile>(),
      ]);
      const lu = await auPlus(deux, REPONSE_MS).catch(() => null);
      if (!lu || lu[0].error || lu[1].error) {
        setRefreshedFor(onlineId);
        return;
      }
      couple = lu[0].data ?? null;
      partner = lu[1].data ?? null;
    }
    const next = { profile: profile ?? null, couple, partner };
    setAccount(next);
    writeCache(next);
    setRefreshedFor(onlineId);
  }, [onlineId]);

  useEffect(() => {
    let alive = true;
    // Sans réseau, le renouvellement du jeton peut traîner : on n'attend pas plus de 2,5 s.
    const timer = setTimeout(() => alive && setReady(true), 2500);
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!alive) return;
        if (data.session) setSession(data.session);
      })
      .catch(() => {})
      .finally(() => alive && setReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (next) setSession(next);
      else if (event === 'SIGNED_OUT') {
        setSession(null);
        setAccount(EMPTY);
        writeCache(null);
      }
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // refresh() ne met l'état à jour qu'après les requêtes réseau, pas de rendu en cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  // Première connexion sans cache : on attend le profil avant d'afficher un écran.
  const waitingProfile = !!onlineId && account.profile?.id !== onlineId && refreshedFor !== onlineId;
  const unreachable = !!onlineId && !account.profile && refreshedFor === onlineId;
  const value = useMemo(
    () => ({ userId, loading: (!ready && !account.profile) || waitingProfile, unreachable, ...account, refresh }),
    [userId, ready, waitingProfile, unreachable, account, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}

/** Les deux personnes de l'espace, avec leurs vrais prénoms. */
export function usePeople() {
  const { userId, profile, partner } = useAuth();
  return useMemo(() => {
    const me = userId ?? '';
    const partnerId = partner?.id ?? null;
    const names: Record<string, string> = { [me]: profile?.display_name || 'Moi' };
    if (partnerId) names[partnerId] = partner?.display_name || 'Ma moitié';
    return { me, partnerId, ids: partnerId ? [me, partnerId] : [me], name: (id: string | null | undefined) => (id === 'both' ? 'Nous deux' : ((id && names[id]) || 'Quelqu’un')) };
  }, [userId, profile, partner]);
}
