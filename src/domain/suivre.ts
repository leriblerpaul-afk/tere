import type { Credit, ItemType, Stage } from '@/data/tables';
import { dayOf } from '@/lib/dates';

/** Ce que reçoit un proche : rien d'autre n'existe de son côté. Voir `tere_follow_feed` dans tere.sql. */
export interface Etape {
  id: string;
  island: string;
  name: string;
  from: string;
  /** Null tant qu'on y est encore. */
  to: string | null;
}
export interface PhotoPubliee {
  id: string;
  path: string;
  w: number | null;
  h: number | null;
  credit?: Credit | null;
  /** Adresse signée. Null tant que le téléphone d'un voyageur ne l'a pas préparée. */
  url?: string | null;
}
export interface VocalPublie {
  id: string;
  path: string;
  name: string;
  url?: string | null;
}
export interface Prevu {
  id: string;
  stage: string | null;
  type: ItemType;
  title: string;
  start: string;
  end: string | null;
  mode: string | null;
}
export interface Programme {
  stages: Etape[];
  items: Prevu[];
}
export interface Commentaire {
  id: string;
  name: string;
  text: string;
  at: string;
  /** Écrit par l'un des deux voyageurs. */
  owner: boolean;
  mine: boolean;
}
export interface JourPublie {
  day: string;
  words: { name: string; text: string }[];
  photos: PhotoPubliee[];
  /** Absent tant que tere.sql n'a pas été relancé. */
  audio?: VocalPublie[];
  likes: number;
  liked: boolean;
  comments: Commentaire[];
}
export interface FilProches {
  names: string[];
  me: { name: string; blocked: boolean } | null;
  stages: Etape[];
  days: JourPublie[];
  /** Itinéraire prévu. Null si les voyageurs le cachent, absent tant que tere.sql n'a pas été relancé. */
  program?: Programme | null;
}

export const nomsDe = (names: string[]) => names.join(' et ') || 'Nos voyageurs';

/** Étape du jour. Le jour d'un départ appartient à l'île où l'on arrive. */
export const etapeDuJour = (stages: Etape[], day: string): Etape | null => [...stages].reverse().find((s) => s.from <= day && (!s.to || day <= s.to)) ?? null;

/** Les journées dans l'ordre reçu (la plus récente d'abord), avec l'étape annoncée une seule fois quand elle change. */
export const journeesParEtape = (fil: Pick<FilProches, 'stages' | 'days'>): { jour: JourPublie; etape: Etape | null; nouvelle: boolean }[] =>
  fil.days.map((jour, n) => {
    const etape = etapeDuJour(fil.stages, jour.day);
    const avant = n ? etapeDuJour(fil.stages, fil.days[n - 1].day) : null;
    return { jour, etape, nouvelle: !!etape && etape.id !== avant?.id };
  });

/** Où ils sont : la dernière étape atteinte, si elle n'est pas finie. */
export const etapeEnCours = (stages: Etape[]): Etape | null => {
  const s = stages[stages.length - 1];
  return s && !s.to ? s : null;
};

/** Pour la carte illustrée, qui attend des étapes complètes. */
export const pourLaCarte = (stages: Etape[]): Stage[] => stages.map((s) => ({ id: s.id, island: s.island, name: s.name, place: null, lat: null, lng: null, arrive_on: s.from, depart_on: s.to ?? s.from }) as unknown as Stage);

/** Adresse du lien secret. */
export const lienProches = (origine: string, token: string) => `${origine}/suivre/${token}`;

export interface BlocPrevu {
  id: string;
  etape: Etape | null;
  /** Où ils dorment. */
  nuits: Prevu[];
  jours: { day: string; items: Prevu[] }[];
}

/** L'itinéraire prévu, île par île puis jour par jour. Les vols d'avant et d'après ont leur propre bloc. */
export function blocsPrevus({ stages, items }: Programme): BlocPrevu[] {
  const bloc = (id: string, etape: Etape | null): BlocPrevu => ({ id, etape, nuits: [], jours: [] });
  const avant = bloc('avant', null);
  const apres = bloc('apres', null);
  const blocs = stages.map((s) => bloc(s.id, s));
  for (const i of items) {
    const day = dayOf(i.start);
    const b =
      blocs.find((x) => x.id === i.stage) ??
      (blocs.length && day < blocs[0].etape!.from ? avant : undefined) ??
      blocs.find((x) => x.etape!.from <= day && day < x.etape!.to!) ??
      blocs.find((x) => x.etape!.to === day) ??
      blocs.find((x) => day < x.etape!.from) ??
      (blocs.length && day > blocs[blocs.length - 1].etape!.to! ? apres : avant);
    if (i.type === 'hebergement') {
      b.nuits.push(i);
      continue;
    }
    const j = b.jours.find((x) => x.day === day);
    if (j) j.items.push(i);
    else b.jours.push({ day, items: [i] });
  }
  return [avant, ...blocs, apres].filter((b) => b.etape || b.nuits.length || b.jours.length);
}

/** Le bloc à ouvrir d'office : celui du jour, sinon le prochain. */
export const blocDuMoment = (blocs: BlocPrevu[], today: string): string | null =>
  (blocs.find((b) => b.etape && b.etape.from <= today && today < b.etape.to!) ?? blocs.find((b) => b.etape && b.etape.from > today))?.id ?? null;
