import type { Task } from '@/data/tables';

/** Trois grands volets : les démarches, les réservations, et ce qu'on prépare chez soi. */
export type FamilleId = 'admin' | 'reserver' | 'preparer';
export interface FamilleTaches {
  id: FamilleId;
  titre: string;
  sous: string;
  emoji: string;
  /** Île dont le volet prend le tissu. */
  tissu: string;
}
export const FAMILLES: FamilleTaches[] = [
  { id: 'admin', titre: 'Administratif', sous: 'Papiers, assurance, argent', emoji: '🗂️', tissu: 'moorea' },
  { id: 'reserver', titre: 'À réserver', sous: 'Vols, logements, sorties', emoji: '✈️', tissu: 'tahiti' },
  { id: 'preparer', titre: 'À préparer', sous: 'Santé, téléphone, maison', emoji: '🎒', tissu: 'huahine' },
];

export interface Categorie {
  /** Ce qui est gardé dans `theme`, sans l'emoji choisi pour une tâche. */
  id: string;
  famille: FamilleId;
  label: string;
  emoji: string;
}
const cat = (famille: FamilleId) => (id: string, emoji: string, label: string): Categorie => ({ id, famille, label, emoji });
const [a, r, p] = [cat('admin'), cat('reserver'), cat('preparer')];

/** Les identifiants sont enregistrés et servent dans les imports : on peut en ajouter, jamais en renommer. */
export const CATEGORIES_TACHES: Categorie[] = [
  a('papiers', '🛂', 'Passeports et visas'),
  a('documents', '📄', 'Documents et copies'),
  a('douane', '🛃', 'Douane'),
  a('assurance', '🛟', 'Assurance'),
  a('argent', '💳', 'Banque et argent'),
  a('travail', '💼', 'Congés et travail'),
  r('vols', '✈️', 'Vols'),
  r('vols_iles', '🛩️', 'Vols entre les îles'),
  r('bateau', '⛴️', 'Ferry et bateau'),
  r('logement', '🛖', 'Logements'),
  r('vehicule', '🚗', 'Voiture et scooter'),
  r('transfert', '🚕', 'Taxi et navettes'),
  r('activites', '🤿', 'Activités et sorties'),
  r('restos', '🍽️', 'Restaurants'),
  r('reservations', '🎫', 'Autres réservations'),
  p('sante', '🩺', 'Santé'),
  p('achats', '🛍️', 'Achats'),
  p('valise', '🧳', 'Vêtements et valise'),
  p('telephone', '📱', 'Téléphone et internet'),
  p('photo', '📷', 'Photo et vidéo'),
  p('maison', '🏡', 'Maison'),
  p('animaux', '🐾', 'Animaux et plantes'),
  p('cadeaux', '🎁', 'Cadeaux'),
  p('divers', '✨', 'Divers'),
];
const BY_ID = new Map(CATEGORIES_TACHES.map((c) => [c.id, c]));
const DIVERS = BY_ID.get('divers')!;

/** Catégorie précise des tâches de départ, rangées avant dans un thème plus large. */
const PRECISE: Record<string, string> = {
  permis: 'documents', copies: 'documents', biosecurite: 'douane', vols: 'vols', 'vols-iles': 'vols_iles', hebergements: 'logement', baleines: 'activites', ferry: 'bateau',
  plongee: 'activites', voiture: 'vehicule', aeroport: 'transfert', enregistrement: 'vols',
};
const refDe = (ref: string | null | undefined) => /^tere-([^:]+)/.exec(ref ?? '')?.[1] ?? '';

// ---------- écriture dans `theme` ----------
// « vols », « vols|🐠 » (emoji choisi pour la tâche), « perso/preparer/🐠/Snorkeling » (catégorie à vous).
// Une catégorie à vous vit dans les tâches qui l'utilisent : elle se partage avec elles, sans table de plus.

const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3)/u;
/** Le dernier emoji d'un texte (celui qu'on vient de taper), ou null. */
export function lireEmoji(text: string): string | null {
  const parts = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? Array.from(new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(text), (s) => s.segment) : (text.match(/\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\ufe0f\u{1f3fb}-\u{1f3ff}]*(?:\u200d\p{Extended_Pictographic}[\ufe0f\u{1f3fb}-\u{1f3ff}]*)*/gu) ?? []);
  return parts.filter((s) => EMOJI.test(s) && s.length <= 40).pop() ?? null;
}

export const NOM_MAX = 30;
export function creerCategorie(famille: FamilleId, nom: string, emoji: string): Categorie | null {
  const label = nom.replace(/[|/\s]+/g, ' ').trim().slice(0, NOM_MAX).trim();
  const e = lireEmoji(emoji);
  return label && e ? { id: `perso/${famille}/${e}/${label}`, famille, label, emoji: e } : null;
}

function categorie(id: string): Categorie | null {
  const connue = BY_ID.get(id);
  if (connue) return connue;
  const m = /^perso\/([a-z]+)\/([^/|]+)\/([^/|]+)$/.exec(id);
  const f = m && FAMILLES.find((x) => x.id === m[1]);
  return f ? creerCategorie(f.id, m[3], m[2]) : null;
}

/** Sépare catégorie et emoji ; null si ce n'est pas un `theme` de Tere. */
export function lireTheme(theme: string): { cat: Categorie; emoji: string | null; choisi: boolean } | null {
  const [id, emoji] = theme.split('|');
  const c = categorie(id);
  return c && { cat: c, emoji: emoji ? lireEmoji(emoji) : null, choisi: emoji !== undefined };
}
/** La barre finale marque un choix fait à la main : il passe devant le rangement d'origine. */
export const ecrireTheme = (c: Categorie, emoji: string | null) => `${c.id}|${emoji ?? ''}`;

type AvecTheme = Pick<Task, 'theme' | 'ref'>;
export function categorieDe(t: AvecTheme): Categorie {
  const lu = lireTheme(t.theme);
  if (!lu) return DIVERS;
  return (!lu.choisi && BY_ID.get(PRECISE[refDe(t.ref)] ?? '')) || lu.cat;
}
export const emojiChoisi = (t: Pick<Task, 'theme'>) => lireTheme(t.theme)?.emoji ?? null;

const rang = (c: Categorie) => {
  const k = CATEGORIES_TACHES.findIndex((x) => x.id === c.id);
  return k < 0 ? 999 : k;
};
/** Tâches groupées par catégorie, dans l'ordre des volets, les vôtres à la fin. */
export function parCategorie<T extends AvecTheme>(tasks: T[]): { cat: Categorie; list: T[] }[] {
  const m = new Map<string, { cat: Categorie; list: T[] }>();
  for (const t of tasks) {
    const c = categorieDe(t);
    const g = m.get(c.id);
    if (g) g.list.push(t);
    else m.set(c.id, { cat: c, list: [t] });
  }
  return [...m.values()].sort((x, y) => rang(x.cat) - rang(y.cat) || x.cat.label.localeCompare(y.cat.label, 'fr'));
}
/** Catégories proposées dans un volet : celles de Tere, puis les vôtres. */
export function categoriesDuVolet(famille: FamilleId, tasks: AvecTheme[], enCours: Categorie): Categorie[] {
  const perso = parCategorie(tasks).map((g) => g.cat).concat(enCours).filter((c) => c.famille === famille && !BY_ID.has(c.id));
  return [...CATEGORIES_TACHES.filter((c) => c.famille === famille), ...new Map(perso.map((c) => [c.id, c])).values()];
}
