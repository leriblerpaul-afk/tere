import detailCarte from '@/content/carte/detail.json';
import sortes from '@/content/carte/sortes.json';
import { ile, ILES } from '@/content/iles';
import type { Item, ItemType, Stage } from '@/data/tables';

/** Lieu réuni par scripts/lieux.mjs (OpenStreetMap, Overture Maps, Wikidata, Tahiti Tourisme). */
export interface Lieu {
  /** « n123 », « w123 » ou « r123 » : OpenStreetMap ; « o… » : Overture ; « q… » : Wikidata ; « m-… » : relevé à la main ; « ici » : point posé sur la carte. */
  id: string;
  genre: Genre;
  sorte: string;
  nom?: string;
  lat: number;
  lng: number;
  tel?: string;
  site?: string;
  horaires?: string;
  cuisine?: string;
  etoiles?: number;
  adresse?: string;
  altitude?: number;
  /** Peu de signes que le lieu existe encore. */
  incertain?: boolean;
  /** Posé au milieu de la commune, faute de mieux : absent de la carte, présent dans la recherche. */
  approx?: boolean;
}
export type Genre = 'dormir' | 'manger' | 'faire' | 'achats' | 'utile' | 'services' | 'nature';
export const GENRES: { value: Genre; label: string }[] = [
  { value: 'dormir', label: 'Dormir' },
  { value: 'manger', label: 'Manger' },
  { value: 'faire', label: 'À faire' },
  { value: 'achats', label: 'Magasins' },
  { value: 'utile', label: 'Pratique' },
  { value: 'services', label: 'Services' },
  { value: 'nature', label: 'Baies et vallées' },
];
export const TYPE_DU_GENRE: Record<Genre, ItemType> = { dormir: 'hebergement', manger: 'repas', faire: 'activite', achats: 'activite', utile: 'note', services: 'note', nature: 'activite' };

const SORTE = sortes as unknown as Record<string, [Genre, string]>;
export const sorteLabel = (l: Lieu) => SORTE[l.sorte]?.[1] ?? 'Lieu';
export const nomLieu = (l: Lieu) => l.nom ?? sorteLabel(l);

const CUISINE: Record<string, string> = { pizza: 'pizza', italian_pizza: 'pizza', burger: 'burgers', french: 'cuisine française', regional: 'cuisine locale', local: 'cuisine locale', tahitian: 'cuisine tahitienne', polynesian: 'cuisine polynésienne', fish: 'poisson', seafood: 'fruits de mer', chinese: 'cuisine chinoise', sandwich: 'sandwichs', coffee_shop: 'café', asian: 'cuisine asiatique', barbecue: 'grillades', grill: 'grillades', steak_house: 'grillades', ice_cream: 'glaces', italian: 'cuisine italienne', crepe: 'crêpes', breakfast: 'petit déjeuner', chicken: 'poulet', american: 'cuisine américaine', cake: 'gâteaux', japanese: 'cuisine japonaise', sushi: 'sushis', salad: 'salades', international: 'cuisine du monde', juice: 'jus', smoothie: 'smoothies', vegetarian: 'végétarien', vietnamese: 'cuisine vietnamienne', dessert: 'desserts' };
/** « pizza;burger » → « pizza, burgers ». Un mot sans traduction n'est pas montré. */
export const cuisineLabel = (l: Lieu) => [...new Set((l.cuisine ?? '').split(/[;,]/).map((x) => CUISINE[x.trim()]).filter(Boolean))].join(', ');

const JOURS: Record<string, string> = { Mo: 'lun.', Tu: 'mar.', We: 'mer.', Th: 'jeu.', Fr: 'ven.', Sa: 'sam.', Su: 'dim.', PH: 'jours fériés' };
/** « Mo-Sa 09:00-22:00; Su off » → « lun. à sam. 9 h à 22 h, dim. fermé ». Null si la notation est trop particulière. */
export function horairesLabel(brut: string | undefined): string | null {
  if (!brut) return null;
  if (brut.trim() === '24/7') return 'Toujours ouvert';
  if (!/^[\d:\-,;+ ]*$/.test(brut.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, ''))) return null;
  const heure = (h: string) => `${Number(h.slice(0, 2))} h${h.slice(3) === '00' ? '' : ` ${h.slice(3)}`}`;
  return brut
    .split(';')
    .map((bout) =>
      bout
        .trim()
        .replace(/\s*,\s*/g, ', ')
        .replace(/\b(\d\d:\d\d)\s*-\s*(\d\d:\d\d)/g, (_, a: string, b: string) => `${heure(a)} à ${heure(b)}`)
        .replace(/\b(\d\d:\d\d)\+/g, (_, a: string) => `à partir de ${heure(a)}`)
        .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)-(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (_, a: string, b: string) => `${JOURS[a]} à ${JOURS[b]}`)
        .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (j: string) => JOURS[j])
        .replace(/\boff\b/g, 'fermé'),
    )
    .filter(Boolean)
    .join('\n');
}

/** Sans accents, sans ʻeta ni apostrophe : « hotel » trouve « Hôtel », « moorea » trouve « Moʻorea ». */
export const simple = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036fʻʼ’‘'`]/g, '')
    .toLowerCase()
    .trim();

/** Autres mots que l'on tape pour trouver une sorte de lieu. */
const MOTS_EN_PLUS: Record<string, string> = { mode: 'habits boutique fringues', maillots: 'habits vetements', bijoux: 'perle bijouterie', supermarket: 'courses magasin', convenience: 'courses epicerie', fast_food: 'food truck', atm: 'argent retrait banque', bank: 'argent retrait distributeur', dive_centre: 'club', culte: 'eglise', coiffeur: 'coiffeur manucure', beach: 'baignade', mise_a_eau: 'rampe' };

/** Lieux d'un genre, ou qui répondent à tous les mots cherchés. Avec un nom d'abord, les sommets à la fin. */
export function chercherLieux(lieux: Lieu[], texte: string, genre: Genre | null): Lieu[] {
  const mots = simple(texte).split(/\s+/).filter(Boolean);
  return lieux
    .filter((l) => (!genre || l.genre === genre) && mots.every((m) => simple(`${l.nom ?? ''} ${sorteLabel(l)} ${cuisineLabel(l)} ${l.adresse ?? ''} ${MOTS_EN_PLUS[l.sorte] ?? ''}`).includes(m)))
    .sort((a, b) => rang(a) - rang(b) || nomLieu(a).localeCompare(nomLieu(b), 'fr'));
}
const RANG_GENRE: Record<Genre, number> = { faire: 0, dormir: 0, manger: 0, achats: 1, utile: 1, services: 2, nature: 2 };
/** Ordre d'affichage : ce qui sert au voyage et qui est sûr d'abord. */
export const rang = (l: Lieu) => RANG_GENRE[l.genre] + (l.sorte === 'peak' ? 2 : 0) + (l.nom ? 0 : 1) + (l.incertain || l.approx ? 1 : 0);
/** Commerces, services et lieux-dits : montrés seulement de près quand tout est affiché. */
export const discret = (l: Lieu) => RANG_GENRE[l.genre] > 0 && l.genre !== 'utile';
/** D'où vient la fiche. */
export const sourceLieu = (l: Lieu) => (/^[nwr]\d/.test(l.id) ? 'OpenStreetMap' : l.id.startsWith('q') ? 'Wikidata' : l.id.startsWith('m-') ? 'Tahiti Tourisme' : 'Overture Maps');

/** L'élément du voyage créé depuis ce lieu, s'il existe déjà. */
export const dejaGarde = (items: Item[], l: Lieu) => (l.id === 'ici' ? undefined : items.find((i) => i.details?.osm === l.id));

/** Colonnes d'une idée faite à partir d'un lieu. Les infos viennent d'OpenStreetMap et restent à vérifier. */
export function ideeDuLieu(l: Lieu, island: string, type: ItemType, titre: string): Partial<Item> {
  const horaires = horairesLabel(l.horaires);
  const notes = [cuisineLabel(l).replace(/^./, (x) => x.toUpperCase()), horaires ? `Horaires selon OpenStreetMap, à vérifier :\n${horaires}` : ''].filter(Boolean).join('\n');
  return {
    type,
    title: titre.trim().slice(0, 200) || nomLieu(l),
    status: 'idee',
    // Une position approximative tromperait la carte et l'itinéraire : on garde seulement l'adresse.
    lat: l.approx ? null : l.lat,
    lng: l.approx ? null : l.lng,
    place: l.adresse ?? null,
    phone: l.tel?.split(';')[0].trim() ?? null,
    url: l.site ?? null,
    notes: notes || null,
    details: { ile: island, ...(l.id === 'ici' ? {} : { osm: l.id }) },
  };
}

type Cadre = [number, number, number, number];
export const CARTE_DU = detailCarte.extrait_le;
export const LIEUX_DU = detailCarte.lieux_le;
const DETAIL = detailCarte.iles as unknown as Record<string, { cadre: Cadre; octets: number; lieux: number }>;
export const aUneCarte = (id: string) => id in DETAIL;
export const cadreIle = (id: string): Cadre => DETAIL[id].cadre;

/** Îles à explorer : celles du voyage d'abord, dans l'ordre, puis les autres. */
export function ilesAExplorer(stages: Stage[]) {
  const voyage = [...new Set(stages.map((s) => s.island))].filter(aUneCarte);
  return [...voyage.map(ile), ...ILES.filter((x) => aUneCarte(x.id) && !voyage.includes(x.id))];
}
/** Île demandée, sinon la première du voyage. */
export const ileDeDepart = (demande: string | undefined, stages: Stage[]) => (demande && aUneCarte(demande) ? demande : (ilesAExplorer(stages)[0]?.id ?? 'tahiti'));
