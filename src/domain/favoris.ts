import { ILES } from '@/content/iles';
import type { Item, Like } from '@/data/tables';
import { distanceKm } from '@/lib/geo';
import { uuid5 } from '@/lib/uuid5';

import { cadreIle, ideeDuLieu, simple, TYPE_DU_GENRE, type Lieu } from './explorer';
import { likeId } from './ideas';

/**
 * Favoris Google Maps exportés par Google Takeout, lus sur le téléphone : ni clé, ni compte, ni appel à Google.
 * - « Maps (vos adresses) » : un fichier GeoJSON des lieux étoilés, avec leur position.
 * - « Enregistré » : un CSV par liste (Favoris, À visiter…), sans position, mais dont le lien contient une zone.
 */
export interface Favori {
  nom: string;
  /** Lien Google Maps, gardé tel quel : il ouvre la fiche avec ses avis. */
  url: string | null;
  note: string | null;
  adresse: string | null;
  lat: number | null;
  lng: number | null;
  /** Position déduite du lien, juste à un ou deux kilomètres près. */
  approx: boolean;
}

/** Zone d'un lien Google Maps : la première moitié de son identifiant (« 0x…:0x… ») est une cellule S2. */
export function positionS2(hex: string): { lat: number; lng: number } {
  // Seize chiffres hexadécimaux, lus deux bits à la fois : BigInt n'existe pas partout.
  const bits = [...hex.replace(/^0x/, '').padStart(16, '0')].map((c) => parseInt(c, 16).toString(2).padStart(4, '0')).join('');
  const face = parseInt(bits.slice(0, 3), 2);
  const IJ = [[0, 1, 3, 2], [0, 2, 3, 1], [3, 2, 0, 1], [3, 1, 0, 2]];
  const TOURNE = [1, 0, 0, 3];
  let o = face & 1;
  let i = 0;
  let j = 0;
  for (let k = 0; k < 30; k++) {
    const p = parseInt(bits.slice(3 + 2 * k, 5 + 2 * k), 2);
    const ij = IJ[o][p];
    i = i * 2 + (ij >> 1);
    j = j * 2 + (ij & 1);
    o ^= TOURNE[p];
  }
  const uv = (n: number) => {
    const s = (n + 0.5) / 2 ** 30;
    return s >= 0.5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) * (1 - s)) / 3;
  };
  const u = uv(i);
  const v = uv(j);
  const [x, y, z] = [[1, u, v], [-u, 1, v], [-u, -v, 1], [-1, -v, -u], [v, -1, -u], [v, u, -1]][face] ?? [1, 0, 0];
  return { lat: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI, lng: (Math.atan2(y, x) * 180) / Math.PI };
}

type Position = Pick<Favori, 'lat' | 'lng' | 'approx'>;
const SANS: Position = { lat: null, lng: null, approx: false };
const exacte = (lat: number, lng: number): Position => (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0) ? { lat, lng, approx: false } : SANS);

export function positionDuLien(lien: string): Position {
  let url = lien;
  try {
    url = decodeURIComponent(lien);
  } catch {
    // lien mal formé : lu tel quel
  }
  const point = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(url) ?? /\/(?:search|place|dir)\/\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(url) ?? /[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(url);
  if (point) return exacte(Number(point[1]), Number(point[2]));
  const zone = /0x([0-9a-f]{12,16}):0x[0-9a-f]+/i.exec(url);
  return zone ? { ...positionS2(zone[1]), approx: true } : SANS;
}

/** Lignes d'un CSV, guillemets et retours à la ligne compris. */
export function lireCsv(texte: string): string[][] {
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = '';
  let cite = false;
  const t = texte.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (cite) {
      if (c !== '"') champ += c;
      else if (t[i + 1] === '"') champ += t[++i];
      else cite = false;
    } else if (c === '"' && !champ) cite = true;
    else if (c === ',' || c === '\n') {
      ligne.push(champ.trim());
      champ = '';
      if (c === '\n') {
        lignes.push(ligne);
        ligne = [];
      }
    } else champ += c;
  }
  lignes.push([...ligne, champ.trim()]);
  return lignes.filter((l) => l.some(Boolean));
}

const texte = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const lienSur = (v: unknown) => (typeof v === 'string' && /^https?:\/\/[^\s]+$/i.test(v.trim()) ? v.trim() : null);
type Obj = Record<string, unknown>;
const objet = (v: unknown): Obj => (typeof v === 'object' && v !== null ? ((Array.isArray(v) ? v[0] : v) as Obj) : {});

function lireGeoJson(racine: Obj): Favori[] {
  const out: Favori[] = [];
  for (const f of racine.features as unknown[]) {
    const p = objet(objet(f).properties);
    // Google a changé le nom des champs avec les années.
    const ou = objet(p.location ?? p.Location);
    const url = lienSur(p.google_maps_url ?? p['Google Maps URL']);
    const xy = objet(objet(f).geometry).coordinates;
    const p1 = Array.isArray(xy) ? exacte(Number(xy[1]), Number(xy[0])) : SANS;
    const nom = texte(ou.name ?? ou['Business Name'] ?? p.Title ?? p.name);
    const adresse = texte(ou.address ?? ou.Address);
    if (nom || adresse) out.push({ nom: (nom ?? adresse)!.slice(0, 200), url, note: texte(p.Comment ?? p.comment), adresse, ...(p1.lat === null && url ? positionDuLien(url) : p1) });
  }
  return out;
}

/** Lit un des fichiers de Takeout. Null si ce n'en est pas un. */
export function lireFavoris(contenu: string): Favori[] | null {
  const t = contenu.replace(/^\uFEFF/, '').trim();
  if (t.startsWith('{')) {
    try {
      const racine = objet(JSON.parse(t));
      return Array.isArray(racine.features) ? lireGeoJson(racine) : null;
    } catch {
      return null;
    }
  }
  const lignes = lireCsv(t);
  // Une liste décrite commence par sa description : l'en-tête est la première ligne qui a une colonne URL.
  const e = lignes.findIndex((l) => l.some((c) => simple(c) === 'url'));
  if (e < 0) return null;
  const tete = lignes[e].map(simple);
  const col = (...noms: string[]) => tete.findIndex((c) => noms.includes(c));
  const [nom, url, note, avis] = [col('title', 'titre'), col('url'), col('note'), col('comment', 'commentaire')];
  if (nom < 0) return null;
  return lignes.slice(e + 1).flatMap((l) => {
    const lien = lienSur(l[url]);
    if (!l[nom] && !lien) return [];
    return [{ nom: (l[nom] || 'Lieu enregistré').slice(0, 200), url: lien, note: texte([l[note], avis < 0 ? '' : l[avis]].filter(Boolean).join('\n')), adresse: null, ...(lien ? positionDuLien(lien) : SANS) }];
  });
}

/** Île d'un favori : dans son cadre, ou juste à côté si la position vient du lien. */
export function ileDuFavori(f: Position): string | null {
  if (f.lat === null || f.lng === null) return null;
  const { lat, lng } = f;
  const dans = (marge: number) => ILES.filter(({ id }) => {
    const [o, s, e, n] = cadreIle(id);
    return lng > o - marge && lng < e + marge && lat > s - marge && lat < n + marge;
  });
  const iles = dans(0).length ? dans(0) : f.approx ? dans(0.04) : [];
  return iles.sort((a, b) => distanceKm({ lat, lng }, a) - distanceKm({ lat, lng }, b))[0]?.id ?? null;
}

/** Le lieu d'Explorer qui correspond : même nom, au bon endroit. */
export function lieuDuFavori(f: Favori, lieux: Lieu[]): Lieu | undefined {
  if (f.lat === null || f.lng === null) return undefined;
  const ici = { lat: f.lat, lng: f.lng };
  const nom = simple(f.nom).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!nom) return undefined;
  const loin = (l: Lieu) => distanceKm(ici, l);
  return lieux
    .filter((l) => {
      if (!l.nom) return false;
      const n = simple(l.nom).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      const inclus = Math.min(n.length, nom.length) >= 5 && (` ${n} `.includes(` ${nom} `) || ` ${nom} `.includes(` ${n} `));
      return n === nom ? l.approx || loin(l) < (f.approx ? 5 : 1) : inclus && !l.approx && loin(l) < (f.approx ? 1.5 : 0.25);
    })
    .sort((a, b) => Number(!!a.approx) - Number(!!b.approx) || loin(a) - loin(b))[0];
}

export interface FavoriPlace {
  favori: Favori;
  ile: string;
  lieu: Lieu | undefined;
  /** Élément du voyage à créer, ou seulement à aimer s'il existe déjà. */
  itemId: string;
  existe: boolean;
  /** J'ai déjà mis un cœur dessus. */
  aime: boolean;
}

const cle = (f: Favori) => /0x[0-9a-f]+:0x[0-9a-f]+/i.exec(f.url ?? '')?.[0].toLowerCase() ?? /cid=(\d+)/.exec(f.url ?? '')?.[1] ?? `${simple(f.nom)}|${f.lat?.toFixed(3)}|${f.lng?.toFixed(3)}`;

/** Range les favoris polynésiens par île, sans doublon. Les autres (Paris, Rome…) ne sont que comptés. */
export function placerFavoris(favoris: Favori[], lieuxDe: (ile: string) => Lieu[], items: Item[], likes: Like[], ctx: { tripId: string; me: string }): { places: FavoriPlace[]; ailleurs: number; sansPosition: string[] } {
  const vus = new Set<string>();
  const sansPosition: string[] = [];
  const places: FavoriPlace[] = [];
  let ailleurs = 0;
  for (const favori of favoris) {
    if (favori.lat === null) {
      sansPosition.push(favori.nom);
      continue;
    }
    const ile = ileDuFavori(favori);
    if (!ile) {
      ailleurs++;
      continue;
    }
    const lieu = lieuDuFavori(favori, lieuxDe(ile));
    const voulu = uuid5(ctx.tripId, 'favori', lieu ? lieu.id : cle(favori));
    const deja = items.find((i) => i.id === voulu || (lieu && i.details?.osm === lieu.id)) ?? items.find((i) => simple(i.title) === simple(favori.nom) && i.details?.ile === ile);
    const itemId = deja?.id ?? voulu;
    if (vus.has(itemId)) continue;
    vus.add(itemId);
    places.push({ favori, ile, lieu, itemId, existe: !!deja, aime: likes.some((l) => l.item_id === itemId && l.user_id === ctx.me) });
  }
  return { places: places.sort((a, b) => ILES.findIndex((i) => i.id === a.ile) - ILES.findIndex((i) => i.id === b.ile) || a.favori.nom.localeCompare(b.favori.nom, 'fr')), ailleurs, sansPosition };
}

/** Lignes à enregistrer : une idée par lieu nouveau, et mon cœur sur chacun. */
export function lignesFavoris(places: FavoriPlace[], ctx: { tripId: string; me: string }) {
  const idees = places.filter((p) => !p.existe).map(({ favori: f, ile, lieu, itemId }) => {
    // Une position déduite du lien n'est pas assez juste pour la carte : l'idée garde le lien Google.
    const base: Lieu = lieu ?? { id: 'ici', genre: 'faire', sorte: 'ici', lat: f.lat!, lng: f.lng!, approx: f.approx || undefined };
    const idee = ideeDuLieu(base, ile, TYPE_DU_GENRE[base.genre], f.nom);
    return { ...idee, id: itemId, trip_id: ctx.tripId, place: idee.place ?? f.adresse, url: f.url ?? idee.url, notes: [f.note, idee.notes].filter(Boolean).join('\n') || null, deleted_at: null };
  });
  const coeurs = places.filter((p) => !p.aime).map((p) => ({ id: likeId(p.itemId, ctx.me), item_id: p.itemId, user_id: ctx.me, deleted_at: null }));
  return [
    { table: 'tere_items' as const, rows: idees },
    { table: 'tere_likes' as const, rows: coeurs },
  ].filter((b) => b.rows.length);
}
