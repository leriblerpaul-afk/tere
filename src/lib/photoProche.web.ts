import { SUPABASE_KEY, SUPABASE_URL } from './env';

/** Photos publiées, gardées sur le téléphone du proche : chacune n'est téléchargée qu'une fois. */
const RESERVE = 'suivre-photos';
const cle = (path: string) => `/suivre-photo/${path}`;
const adresses = new Map<string, Promise<string | null>>();

async function lire(path: string): Promise<string | null> {
  const reserve = await caches.open(RESERVE).catch(() => null);
  let res = await reserve?.match(cle(path));
  if (!res) {
    res = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/tere/${path}`, { headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!res.ok) return null;
    await reserve?.put(cle(path), res.clone()).catch(() => {});
  }
  return URL.createObjectURL(await res.blob());
}

export function chargerPhoto(path: string): Promise<string | null> {
  const deja = adresses.get(path);
  if (deja) return deja;
  const job = lire(path).catch(() => null);
  adresses.set(path, job);
  // Un échec (réseau) se retente à la prochaine demande.
  void job.then((uri) => uri ?? adresses.delete(path));
  return job;
}

/** Efface de ce téléphone les photos qui ne sont plus publiées. */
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
