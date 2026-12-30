import type { Stage } from '@/data/tables';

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
  likes: number;
  liked: boolean;
  comments: Commentaire[];
}
export interface FilProches {
  names: string[];
  me: { name: string; blocked: boolean } | null;
  stages: Etape[];
  days: JourPublie[];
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
