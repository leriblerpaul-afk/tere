import { Platform } from 'react-native';

import type { Credit } from '@/data/tables';

/** Photo libre trouvée sur Wikimedia Commons (gratuit, sans clé). */
export interface PhotoLibre {
  titre: string;
  legende: string;
  vignette: string;
  width: number;
  height: number;
  credit: Credit;
}

const API = 'https://commons.wikimedia.org/w/api.php';

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': '’' };
/** Les champs de Commons sont du HTML : on n'en garde que le texte. */
export const sansHtml = (h: unknown): string =>
  typeof h !== 'string' ? '' : h.replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&(#?\w+);/g, (_, e: string) => ENTITES[e] ?? (/^#\d+$/.test(e) ? String.fromCodePoint(Number(e.slice(1))) : ' ')).replace(/\s+/g, ' ').trim();

interface Page {
  title: string;
  index?: number;
  imageinfo?: { thumburl?: string; url?: string; descriptionurl?: string; mime?: string; thumbwidth?: number; thumbheight?: number; extmetadata?: Record<string, { value?: unknown }> }[];
}

/** Résultats utilisables : une vraie photo, avec sa licence et sa page. Sans licence connue, on ne la propose pas. */
export function lireCommons(json: unknown): PhotoLibre[] {
  const pages = Object.values((json as { query?: { pages?: Record<string, Page> } })?.query?.pages ?? {});
  return pages
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .flatMap((p) => {
      const i = p.imageinfo?.[0];
      const m = i?.extmetadata ?? {};
      const licence = sansHtml(m.LicenseShortName?.value);
      if (!i?.thumburl || !i.descriptionurl || !licence || !/^image\/(jpeg|png|webp)$/.test(i.mime ?? '')) return [];
      return [
        {
          titre: p.title,
          legende: p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replaceAll('_', ' '),
          vignette: i.thumburl,
          width: i.thumbwidth ?? 0,
          height: i.thumbheight ?? 0,
          credit: { auteur: (sansHtml(m.Artist?.value) || 'Auteur non précisé').slice(0, 120), licence, url: i.descriptionurl },
        },
      ];
    });
}

async function appel(params: Record<string, string>): Promise<unknown> {
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', ...params });
  // Wikimedia demande un nom d'application ; un navigateur n'a pas le droit de le changer.
  const res = await fetch(`${API}?${q}`, Platform.OS === 'web' ? undefined : { headers: { 'User-Agent': 'TereApp/1.0' } });
  if (!res.ok) throw new Error(`Wikimedia Commons ne répond pas (${res.status}).`);
  return res.json();
}

/** Deux tailles demandées à l'API plutôt que fabriquées : Wikimedia refuse les largeurs hors de sa liste. */
export const chercherPhotos = async (mots: string) => lireCommons(await appel({ generator: 'search', gsrsearch: `${mots} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '24', iiurlwidth: '330' }));

/** Photos prises à moins de 400 m d'un lieu public, les plus proches d'abord. */
export const photosAutour = async (lat: number, lng: number) => lireCommons(await appel({ generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: '400', ggsnamespace: '6', ggslimit: '24', iiurlwidth: '330' }));

export async function grandeTaille(titre: string): Promise<{ url: string; width: number; height: number }> {
  const [p] = lireCommons(await appel({ titles: titre, iiurlwidth: '1280' }));
  if (!p) throw new Error('Cette photo n’est plus disponible.');
  return { url: p.vignette, width: p.width, height: p.height };
}
