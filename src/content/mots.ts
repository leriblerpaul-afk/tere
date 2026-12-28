import type { Source } from '@/data/tables';
import { dayNumber } from '@/lib/dates';

import kit from './mots.json';

export interface Mot {
  reo: string;
  fr: string;
  note?: string;
  /** Phrase formée à partir de la source, pas recopiée d'elle : à confirmer sur place. */
  deduit?: boolean;
  /** Absent : source officielle. */
  statut?: string;
  sources: { src: string; ref: string }[];
}
export interface Situation {
  id: string;
  titre: string;
  phrases: Mot[];
}

/** Repris tel quel du dépôt reo-tahiti, où chaque phrase a été vérifiée. Ne rien ajouter ici sans source. */
export const SITUATIONS = kit as Situation[];

export const SOURCES_REO: Record<string, Source> = {
  'academie-dico': { titre: 'Académie tahitienne, dictionnaire en ligne', url: 'https://www.farevanaa.pf/fra/dictionnaire' },
  'bo-palier1': { titre: 'Bulletin officiel, programme de tahitien', url: 'https://cache.media.education.gouv.fr/file/27/71/7/palier-1_college_tahitien_219717.pdf' },
  'dcp-200mots': { titre: 'Direction de la culture, 200 mots', url: 'https://www.service-public.pf/dcp/2024/04/10/200-mots/' },
  tryon: { titre: 'Tryon, Parler tahitien en 24 leçons', url: 'https://archive.org/details/parler-tahitien-en-24-lecons' },
};

/** Courts, complets et de source officielle : faits pour être lus en passant. */
const COURTS = SITUATIONS.flatMap((s) => s.phrases).filter((p) => !p.deduit && !p.statut && !p.reo.includes('…') && p.reo.length <= 24);

/** Le même mot pour vous deux, un nouveau chaque jour. */
export const motDuJour = (day: string): Mot => COURTS[dayNumber(day) % COURTS.length];
