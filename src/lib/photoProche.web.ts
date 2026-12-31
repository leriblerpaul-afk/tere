import { SUPABASE_URL } from './env';

/** Photos et vocaux publiés, gardés sur le téléphone du proche : chacun n'est téléchargé qu'une fois. */
const RESERVE = 'suivre-photos';
const cle = (path: string) => `/suivre-photo/${path}`;
const adresses = new Map<string, Promise<string>>();

/** La réserve n'est qu'un confort : absente (certaines fenêtres intégrées) ou muette (Safari), on s'en passe. */
const sansBloquer = <T,>(f: () => Promise<T>): Promise<T | null> =>
  Promise.race([Promise.resolve().then(f).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 1500))]);

async function lire(path: string, url: string | null | undefined): Promise<string> {
  const reserve = await sansBloquer(() => caches.open(RESERVE));
  let res = reserve ? await sansBloquer(() => reserve.match(cle(path))) : null;
  if (!res) {
    if (!url) throw new Error('en route');
    res = await fetch(`${SUPABASE_URL}/storage/v1${url}`);
    if (!res.ok) throw new Error(`code ${res.status}`);
    const copie = res.clone();
    if (reserve) void sansBloquer(() => reserve.put(cle(path), copie));
  }
  return URL.createObjectURL(await res.blob());
}

/**
 * Adresse locale du fichier. `url` : adresse signée, préparée par les voyageurs.
 * Lève « en route » si elle n'est pas prête, « code … » si le serveur refuse, autre chose sans réseau.
 */
export function chargerPhoto(path: string, url: string | null | undefined): Promise<string> {
  const deja = adresses.get(path);
  if (deja) return deja;
  const job = lire(path, url);
  adresses.set(path, job);
  // Un échec se retente à la prochaine demande.
  job.catch(() => adresses.delete(path));
  return job;
}

/** Efface de ce téléphone les fichiers qui ne sont plus publiés. */
export async function oublierPhotos(garder: string[]): Promise<void> {
  try {
    const reserve = await caches.open(RESERVE);
    const ok = new Set(garder.map(cle));
    await Promise.all((await reserve.keys()).filter((r) => !ok.has(decodeURIComponent(new URL(r.url).pathname))).map((r) => reserve.delete(r)));
  } catch {
    // pas de réserve dans ce navigateur
  }
}

/** Appelle `vu` quand l'élément approche de l'écran. */
export function visible(el: unknown, vu: () => void): () => void {
  if (!(el instanceof Element) || typeof IntersectionObserver === 'undefined') {
    vu();
    return () => {};
  }
  const o = new IntersectionObserver((l) => {
    if (l.some((e) => e.isIntersecting)) {
      o.disconnect();
      vu();
    }
  }, { rootMargin: '600px' });
  o.observe(el);
  return () => o.disconnect();
}

/** Ce qu'on dit au proche quand un fichier n'arrive pas. */
export const souciDe = (e: unknown): string => {
  const m = (e as Error)?.message ?? '';
  if (m === 'en route') return 'Elle est en route. Reviens dans un moment.';
  return /^code/.test(m) ? `Le serveur refuse (${m}).` : 'Pas de réseau.';
};
