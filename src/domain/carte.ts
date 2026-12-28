import { ile, ILES, type Ile } from '@/content/iles';
import contours from '@/content/carte/contours.json';
import type { Item, Stage } from '@/data/tables';
import { distanceKm } from '@/lib/geo';

import { transportMode } from './items';
import { legs } from './timeline';

/**
 * Carte illustrée. Le monde est à plat, en centièmes de degré : x vers l'est, y vers le sud.
 * À ces latitudes, resserrer les longitudes d'un même facteur suffit à garder les formes.
 */
export interface Pt {
  x: number;
  y: number;
}
/** Point du monde au centre de l'écran, et pixels par unité. */
export interface Vue extends Pt {
  k: number;
}
const COS = Math.cos((17 * Math.PI) / 180);
export const projeter = (lat: number, lng: number): Pt => ({ x: lng * COS * 100, y: -lat * 100 });
export const versEcran = (p: Pt, v: Vue, w: number, h: number): Pt => ({ x: (p.x - v.x) * v.k + w / 2, y: (p.y - v.y) * v.k + h / 2 });

export interface Boite {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const boiteDe = (pts: Pt[]): Boite => ({ x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)) });

/** Limites : toute la Polynésie d'un coup, ou une plage. */
export const K_MIN = 0.12;
export const K_MAX = 45;
export function cadrer(b: Boite, w: number, h: number, marge = 56): Vue {
  const k = Math.min((w - 2 * marge) / Math.max(b.x1 - b.x0, 1), (h - 2 * marge) / Math.max(b.y1 - b.y0, 1));
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, k: Math.min(9, Math.max(K_MIN, k)) };
}
const TOUT = boiteDe([projeter(-7.8, -155), projeter(-27.7, -134)]);
/** Garde la caméra près des îles : on ne se perd pas au milieu du Pacifique. */
export function borner(v: Vue): Vue {
  'worklet';
  return { x: Math.min(TOUT.x1, Math.max(TOUT.x0, v.x)), y: Math.min(TOUT.y1, Math.max(TOUT.y0, v.y)), k: Math.min(K_MAX, Math.max(K_MIN, v.k)) };
}

export interface Forme {
  /** Île connue la plus proche, ou null pour un îlot sans fiche. */
  ile: string | null;
  sorte: 'terre' | 'recif';
  d: string;
  boite: Boite;
}

/** Îles connues les plus grandes : 40 km suffisent pour y rattacher leurs motu, sauf les grands atolls. */
const PORTEE_KM: Record<string, number> = { rangiroa: 48, fakarava: 40, tahiti: 45, moorea: 16, tahaa: 11, raiatea: 16, borabora: 14 };

let cache: Forme[] | null = null;
/** Contours décodés une fois, regroupés par île : une cinquantaine de tracés au lieu de sept cents. */
export function formes(): Forme[] {
  if (cache) return cache;
  const groupes = new Map<string, { ile: string | null; sorte: Forme['sorte']; d: string[]; pts: Pt[] }>();
  for (const [zone, z] of Object.entries(contours.zones as Record<string, Record<'terre' | 'recif', number[][]>>))
    for (const sorte of ['recif', 'terre'] as const)
      for (const ring of z[sorte]) {
        let lng = 0;
        let lat = 0;
        const pts: Pt[] = [];
        let sLat = 0;
        let sLng = 0;
        for (let i = 0; i < ring.length; i += 2) {
          lng += ring[i];
          lat += ring[i + 1];
          sLat += lat;
          sLng += lng;
          pts.push(projeter(lat / 10000, lng / 10000));
        }
        const n = ring.length / 2;
        const centre = { lat: sLat / n / 10000, lng: sLng / n / 10000 };
        const proche = ILES.map((x) => ({ x, km: distanceKm(centre, x) / (PORTEE_KM[x.id] ?? 25) })).sort((a, b) => a.km - b.km)[0];
        const id = proche.km <= 1 ? proche.x.id : null;
        const key = `${sorte}|${id ?? zone}`;
        const g = groupes.get(key) ?? { ile: id, sorte, d: [], pts: [] };
        g.d.push(`M${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`);
        g.pts.push(...pts);
        groupes.set(key, g);
      }
  cache = [...groupes.values()].map((g) => ({ ile: g.ile, sorte: g.sorte, d: g.d.join(''), boite: boiteDe(g.pts) }));
  return cache;
}

export const boiteIle = (id: string): Boite => {
  const f = formes().filter((x) => x.ile === id);
  if (!f.length) {
    const p = projeter(ile(id).lat, ile(id).lng);
    return { x0: p.x - 8, y0: p.y - 8, x1: p.x + 8, y1: p.y + 8 };
  }
  return { x0: Math.min(...f.map((x) => x.boite.x0)), y0: Math.min(...f.map((x) => x.boite.y0)), x1: Math.max(...f.map((x) => x.boite.x1)), y1: Math.max(...f.map((x) => x.boite.y1)) };
};
export const touche = (a: Boite, b: Boite) => a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0;

/** Point d'une étape : son lieu précis s'il est connu, sinon le centre de l'île. */
export const pointEtape = (s: Stage): Pt => (s.lat !== null && s.lng !== null ? projeter(s.lat, s.lng) : projeter(ile(s.island).lat, ile(s.island).lng));

export interface Troncon {
  de: Pt;
  vers: Pt;
  mode: 'avion' | 'bateau' | 'inconnu';
  label: string;
}
/** Trajets entre deux étapes d'îles différentes. Sans transport saisi, le mode reste inconnu. */
export function troncons(stages: Stage[], items: Item[]): Troncon[] {
  return legs(stages, items)
    .filter((l) => l.after && l.before && l.after.island !== l.before.island)
    .map((l) => {
      const modes = l.items.filter((i) => i.type === 'transport').map(transportMode);
      const mode = modes.includes('avion') ? 'avion' : modes.includes('ferry') ? 'bateau' : 'inconnu';
      return { de: pointEtape(l.after!), vers: pointEtape(l.before!), mode, label: `${l.after!.name} vers ${l.before!.name}${mode === 'avion' ? ', en avion' : mode === 'bateau' ? ', en bateau' : ''}` };
    });
}

/** Points d'un trajet courbé : l'aller et le retour ne se superposent pas. L'avion s'écarte plus. */
export function courbe(a: Pt, b: Pt, mode: Troncon['mode'], n = 24): Pt[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const bosse = mode === 'avion' ? 0.18 : 0.08;
  const c = { x: (a.x + b.x) / 2 + dy * bosse, y: (a.y + b.y) / 2 - dx * bosse };
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  });
}

export interface Marque {
  id: string;
  ile: Ile;
  etapes: Stage[];
  /** Position réelle, et position affichée après écartement des voisines. */
  vrai: Pt;
  at: Pt;
  /** L'île est assez grande à l'écran pour se passer de médaillon. */
  grande: boolean;
}

/**
 * Médaillons et points à l'écran. Les étapes sont toujours visibles et s'écartent si elles se
 * touchent ; les autres îles n'apparaissent que si leur cible de 44 points a la place.
 */
export function marques(stages: Stage[], v: Vue, w: number, h: number): Marque[] {
  const out: Marque[] = [];
  const dehors = (p: Pt) => p.x < -40 || p.y < -40 || p.x > w + 40 || p.y > h + 40;
  const make = (i: Ile, etapes: Stage[]): Marque => {
    const vrai = versEcran(etapes.length ? pointEtape(etapes[0]) : projeter(i.lat, i.lng), v, w, h);
    const b = boiteIle(i.id);
    return { id: i.id, ile: i, etapes, vrai, at: { ...vrai }, grande: Math.max(b.x1 - b.x0, b.y1 - b.y0) * v.k > 150 };
  };
  for (const id of new Set(stages.map((s) => s.island))) {
    const m = make({ ...ile(id), id }, stages.filter((s) => s.island === id));
    if (!dehors(m.vrai)) out.push(m);
  }
  const ECART = 62;
  for (let tour = 0; tour < 40; tour++) {
    let bouge = false;
    for (let a = 0; a < out.length; a++)
      for (let b = a + 1; b < out.length; b++) {
        const dx = out[b].at.x - out[a].at.x || 0.5;
        const dy = out[b].at.y - out[a].at.y || 0.5;
        const d = Math.hypot(dx, dy);
        if (d >= ECART) continue;
        const f = (ECART - d) / 2 / d;
        out[a].at = { x: out[a].at.x - dx * f, y: out[a].at.y - dy * f };
        out[b].at = { x: out[b].at.x + dx * f, y: out[b].at.y + dy * f };
        bouge = true;
      }
    if (!bouge) break;
  }
  for (const i of ILES) {
    if (stages.some((s) => s.island === i.id)) continue;
    const m = make(i, []);
    if (dehors(m.vrai)) continue;
    if (out.some((o) => Math.abs(o.at.x - m.at.x) < (o.etapes.length ? 62 : 74) && Math.abs(o.at.y - m.at.y) < 46)) continue;
    out.push(m);
  }
  return out;
}

export const REGIONS: { value: string; label: string; boite: Boite }[] = [
  { value: 'societe', label: 'Société', boite: boiteDe([projeter(-16.2, -152.5), projeter(-17.95, -149.1)]) },
  { value: 'tuamotu', label: 'Tuamotu', boite: boiteDe([projeter(-14.3, -149), projeter(-17, -144.6)]) },
  { value: 'marquises', label: 'Marquises', boite: boiteDe([projeter(-7.9, -140.8), projeter(-10.6, -138.4)]) },
  { value: 'australes', label: 'Australes', boite: boiteDe([projeter(-22.3, -153), projeter(-24.1, -147.4)]) },
  { value: 'tout', label: 'Toute la Polynésie', boite: boiteDe([projeter(-8, -153), projeter(-24, -135)]) },
];

/** Vue de départ : le voyage s'il existe, sinon la Société. */
export function vueDuVoyage(stages: Stage[], w: number, h: number): Vue {
  if (!stages.length) return cadrer(REGIONS[0].boite, w, h, 40);
  const pts = stages.flatMap((s) => {
    const b = boiteIle(s.island);
    return [pointEtape(s), { x: b.x0, y: b.y0 }, { x: b.x1, y: b.y1 }];
  });
  return cadrer(boiteDe(pts), w, h);
}
