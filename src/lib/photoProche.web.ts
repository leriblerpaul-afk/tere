import { SUPABASE_KEY, SUPABASE_URL } from './env';

/** Photos et vocaux publiés, gardés sur le téléphone du proche : chacun n'est téléchargé qu'une fois. */
const RESERVE = 'suivre-photos';
const cle = (path: string) => `/suivre-photo/${path}`;
const adresses = new Map<string, Promise<string>>();

/** La réserve n'est qu'un confort : absente (certaines fenêtres intégrées) ou muette (Safari), on s'en passe. */
const sansBloquer = <T,>(f: () => Promise<T>): Promise<T | null> =>
  Promise.race([Promise.resolve().then(f).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 1500))]);

/** Certains projets Supabase refusent la nouvelle clé publique dans `authorization` : second essai avec `apikey` seul. */
async function demander(path: string): Promise<Response> {
  const url = `${SUPABASE_URL}/storage/v1/object/authenticated/tere/${path}`;
  const res = await fetch(url, { headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` } });
  if (res.ok) return res;
  const autre = await fetch(url, { headers: { apikey: SUPABASE_KEY } }).catch(() => null);
  return autre?.ok ? autre : res;
}

async function lire(path: string): Promise<string> {
  const reserve = await sansBloquer(() => caches.open(RESERVE));
  let res = reserve ? await sansBloquer(() => reserve.match(cle(path))) : null;
  if (!res) {
    res = await demander(path);
    if (!res.ok) throw new Error(`code ${res.status}`);
    const copie = res.clone();
    if (reserve) void sansBloquer(() => reserve.put(cle(path), copie));
  }
  return URL.createObjectURL(await res.blob());
}

/** Adresse locale du fichier. Lève une erreur sans réseau ou si le serveur refuse. */
export function chargerPhoto(path: string): Promise<string> {
  const deja = adresses.get(path);
  if (deja) return deja;
  const job = lire(path);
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
