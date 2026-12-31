import { CARTE_DU, LIEUX_DU, type Lieu } from '@/domain/explorer';

export const CARTE_POSSIBLE = true;

/**
 * Réserve à part de celle du service worker (qui repart de zéro à chaque version de l'app) :
 * une carte téléchargée reste sur le téléphone jusqu'à la prochaine récolte.
 */
const RESERVE = 'carte-tere';
const adresse = (fichier: string) => `/carte/${fichier}?v=${fichier.endsWith('.json') ? LIEUX_DU : CARTE_DU}`;
const ouvrir = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(RESERVE).catch(() => null));

async function lire(fichier: string): Promise<Response> {
  const reserve = await ouvrir();
  const url = adresse(fichier);
  const deja = await reserve?.match(url);
  if (deja) return deja;
  const res = await fetch(url).catch(() => null);
  // Un fichier absent est remplacé par la page d'accueil : ne pas la prendre pour une carte.
  if (!res?.ok || (res.headers.get('content-type') ?? '').includes('text/html')) {
    // Sans réseau après une mise à jour : la version d'avant vaut mieux que rien.
    const ancienne = await reserve?.match(url, { ignoreSearch: true });
    if (ancienne) return ancienne;
    throw new Error('Carte introuvable.');
  }
  if (reserve) {
    await reserve.delete(url, { ignoreSearch: true });
    await reserve.put(url, res.clone()).catch(() => {});
  }
  return res;
}

export const fondDeCarte = async (ile: string): Promise<ArrayBuffer> => (await lire(`${ile}.pmtiles`)).arrayBuffer();
export const lieuxDe = async (ile: string): Promise<Lieu[]> => (await lire(`${ile}.json`)).json();

export async function cartesAbsentes(iles: string[]): Promise<string[]> {
  const reserve = await ouvrir();
  const la = await Promise.all(iles.map(async (i) => !!(await reserve?.match(adresse(`${i}.pmtiles`))) && !!(await reserve?.match(adresse(`${i}.json`)))));
  return iles.filter((_, n) => !la[n]);
}
export async function telechargerCarte(ile: string): Promise<void> {
  await Promise.all([lire(`${ile}.pmtiles`), lire(`${ile}.json`)]);
}
