import type { MotifId } from '@/design/motifs';

export type Archipel = 'Îles du Vent' | 'Îles Sous-le-Vent' | 'Tuamotu' | 'Marquises' | 'Australes' | 'Gambier';

export interface Ile {
  id: string;
  nom: string;
  archipel: Archipel;
  lat: number;
  lng: number;
  tz: string;
  atoll: boolean;
  motif: MotifId;
  /** Duo de tissus : fond et motif (le texte prend la couleur du motif, contraste AA testé). */
  fond: string;
  encre: string;
}

const T = 'Pacific/Tahiti';
const M = 'Pacific/Marquesas';
const i = (
  id: string, nom: string, archipel: Archipel, lat: number, lng: number, atoll: boolean, motif: MotifId, fond: string, encre: string, tz = T,
): Ile => ({ id, nom, archipel, lat, lng, atoll, motif, fond, encre, tz });

/** Îles connues de l'app, dans l'ordre où on les cherche. Les autres restent possibles à l'import. */
export const ILES: Ile[] = [
  i('tahiti', 'Tahiti', 'Îles du Vent', -17.65, -149.45, false, 'tiare', '#C92A36', '#FFF3E2'),
  i('moorea', 'Moʻorea', 'Îles du Vent', -17.53, -149.83, false, 'uru', '#F5A623', '#1F4A2A'),
  i('huahine', 'Huahine', 'Îles Sous-le-Vent', -16.75, -151.0, false, 'fougere', '#2F6B3C', '#E4F0CF'),
  i('raiatea', 'Raʻiatea', 'Îles Sous-le-Vent', -16.83, -151.43, false, 'apetahi', '#F3E7C8', '#0A1C33'),
  i('tahaa', 'Tahaʻa', 'Îles Sous-le-Vent', -16.62, -151.5, false, 'vanille', '#F3D9A0', '#5B2E1A'),
  i('borabora', 'Bora Bora', 'Îles Sous-le-Vent', -16.5, -151.74, false, 'hibiscus', '#00606A', '#FFD3C7'),
  i('maupiti', 'Maupiti', 'Îles Sous-le-Vent', -16.45, -152.25, false, 'fara', '#6E2443', '#FBCDB8'),
  i('tetiaroa', 'Tetiaroa', 'Îles du Vent', -17.0, -149.56, true, 'poisson', '#BFE6E0', '#0B4A53'),
  i('rangiroa', 'Rangiroa', 'Tuamotu', -15.12, -147.65, true, 'raie', '#5CC8C2', '#0A1C33'),
  i('tikehau', 'Tikehau', 'Tuamotu', -15.0, -148.17, true, 'poisson', '#F9CDBB', '#8E2318'),
  i('fakarava', 'Fakarava', 'Tuamotu', -16.3, -145.6, true, 'corail', '#0E5C8A', '#FFD0C0'),
  i('mataiva', 'Mataiva', 'Tuamotu', -14.88, -148.67, true, 'corail', '#F7DC9B', '#7A2E12'),
  i('ahe', 'Ahe', 'Tuamotu', -14.48, -146.3, true, 'nacre', '#23405E', '#DCE7F0'),
  i('manihi', 'Manihi', 'Tuamotu', -14.4, -145.95, true, 'nacre', '#CFDCE8', '#23405E'),
  i('toau', 'Toau', 'Tuamotu', -15.9, -146.0, true, 'raie', '#12355B', '#A9DDE0'),
  i('nukuhiva', 'Nuku Hiva', 'Marquises', -8.87, -140.14, false, 'ape', '#2F6B3C', '#F7E3A1', M),
  i('uapou', 'Ua Pou', 'Marquises', -9.4, -140.08, false, 'fara', '#F2C14E', '#4A1F35', M),
  i('uahuka', 'Ua Huka', 'Marquises', -8.9, -139.55, false, 'fougere', '#F0D3B0', '#5A2E16', M),
  i('hivaoa', 'Hiva Oa', 'Marquises', -9.77, -139.0, false, 'hibiscus', '#4A1F35', '#F9C2A6', M),
  i('tahuata', 'Tahuata', 'Marquises', -9.95, -139.08, false, 'tiare', '#0B4A53', '#F6E3B4', M),
  i('fatuhiva', 'Fatu Hiva', 'Marquises', -10.48, -138.65, false, 'ape', '#F5B99A', '#4B1F2B', M),
  i('rurutu', 'Rurutu', 'Australes', -22.47, -151.35, false, 'baleine', '#12355B', '#B6E3E4'),
  i('tubuai', 'Tubuai', 'Australes', -23.38, -149.45, false, 'baleine', '#CDE7DF', '#123F4A'),
  i('rimatara', 'Rimatara', 'Australes', -22.65, -152.8, false, 'tiare', '#F6C945', '#5A1E2A'),
  i('raivavae', 'Raivavae', 'Australes', -23.87, -147.66, false, 'fara', '#2B6A5B', '#F8E4B8'),
  i('mangareva', 'Mangareva', 'Gambier', -23.12, -134.97, false, 'nacre', '#E9DCEB', '#3D2352', 'Pacific/Gambier'),
];

const BY_ID = new Map(ILES.map((x) => [x.id, x]));

/** « Raʻiatea », « RAIATEA », « bora-bora » → « raiatea », « borabora ». */
export function ileId(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Île connue, ou une île « sans nom » qui garde un motif et des couleurs corrects. */
export function ile(id: string): Ile {
  return BY_ID.get(id) ?? { id, nom: id.charAt(0).toUpperCase() + id.slice(1), archipel: 'Îles du Vent', lat: -17.65, lng: -149.45, tz: T, atoll: false, motif: 'uru', fond: '#DDEBC8', encre: '#1F4A2A' };
}
export const estConnue = (id: string) => BY_ID.has(id);
