import detailCarte from '@/content/carte/detail.json';
import { ile, ILES } from '@/content/iles';
import type { Item, ItemType, Stage } from '@/data/tables';

/** Lieu relevé dans OpenStreetMap par scripts/carte-detail.mjs. */
export interface Lieu {
  /** Identifiant OpenStreetMap (« n123 »), ou « ici » pour un point posé à la main. */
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
}
export type Genre = 'dormir' | 'manger' | 'faire' | 'utile';
export const GENRES: { value: Genre; label: string }[] = [
  { value: 'dormir', label: 'Dormir' },
  { value: 'manger', label: 'Manger' },
  { value: 'faire', label: 'À faire' },
  { value: 'utile', label: 'Pratique' },
];
export const TYPE_DU_GENRE: Record<Genre, ItemType> = { dormir: 'hebergement', manger: 'repas', faire: 'activite', utile: 'note' };

const SORTE: Record<string, string> = {
  hotel: 'Hôtel', guest_house: 'Pension', hostel: 'Auberge', motel: 'Motel', apartment: 'Location', chalet: 'Bungalow', camp_site: 'Camping', resort: 'Hôtel',
  restaurant: 'Restaurant', cafe: 'Café', fast_food: 'Snack ou roulotte', bar: 'Bar', pub: 'Bar', ice_cream: 'Glacier', food_court: 'Roulottes',
  marketplace: 'Marché', dive_centre: 'Plongée', scuba_diving: 'Plongée', boat_rental: 'Location de bateau', viewpoint: 'Point de vue', attraction: 'À voir', museum: 'Musée', gallery: 'Galerie', aquarium: 'Aquarium', zoo: 'Animaux', theme_park: 'Parc de loisirs',
  waterfall: 'Cascade', beach: 'Plage', peak: 'Sommet', cave_entrance: 'Grotte', spring: 'Source', archaeological_site: 'Site ancien', monument: 'Monument', memorial: 'Mémorial', ruins: 'Ruines', wreck: 'Épave', garden: 'Jardin', park: 'Parc', nature_reserve: 'Réserve naturelle', beach_resort: 'Plage aménagée', marina: 'Marina',
  pharmacy: 'Pharmacie', atm: 'Distributeur', fuel: 'Station-service', drinking_water: 'Eau potable', toilets: 'Toilettes', hospital: 'Hôpital', clinic: 'Dispensaire ou clinique', doctors: 'Médecin', bank: 'Banque', post_office: 'Poste', police: 'Gendarmerie ou police', car_rental: 'Location de voiture', bicycle_rental: 'Location de vélo', ferry_terminal: 'Quai', supermarket: 'Supermarché', convenience: 'Magasin', bakery: 'Boulangerie', aerodrome: 'Aéroport',
};
export const sorteLabel = (l: Lieu) => SORTE[l.sorte] ?? 'Lieu';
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

/** Lieux d'un genre, ou qui répondent à tous les mots cherchés. Avec un nom d'abord, les sommets à la fin. */
export function chercherLieux(lieux: Lieu[], texte: string, genre: Genre | null): Lieu[] {
  const mots = simple(texte).split(/\s+/).filter(Boolean);
  return lieux
    .filter((l) => (!genre || l.genre === genre) && mots.every((m) => simple(`${l.nom ?? ''} ${sorteLabel(l)} ${cuisineLabel(l)} ${l.adresse ?? ''}`).includes(m)))
    .sort((a, b) => rang(a) - rang(b) || nomLieu(a).localeCompare(nomLieu(b), 'fr'));
}
const rang = (l: Lieu) => (l.sorte === 'peak' ? 2 : l.nom ? 0 : 1);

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
    lat: l.lat,
    lng: l.lng,
    place: l.adresse ?? null,
    phone: l.tel?.split(';')[0].trim() ?? null,
    url: l.site ?? null,
    notes: notes || null,
    details: { ile: island, ...(l.id === 'ici' ? {} : { osm: l.id }) },
  };
}

type Cadre = [number, number, number, number];
export const CARTE_DU = detailCarte.extrait_le;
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
