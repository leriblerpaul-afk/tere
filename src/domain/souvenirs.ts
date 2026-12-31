import type { TripFile } from '@/data/files';
import type { Journal } from '@/data/tables';

/** Un vocal est un document audio rattaché à une journée : ni les photos ni le livre ne le voient. */
export const estVocal = (f: Pick<TripFile, 'mime' | 'owner_kind'>) => f.owner_kind === 'day' && f.mime.startsWith('audio/');

export interface JourRaconte {
  day: string;
  photos: TripFile[];
  vocaux: TripFile[];
  /** Premiers mots écrits ce jour-là, ou vide. */
  text: string;
}

/** Les journées qui ont au moins une photo ou un mot, dans l'ordre. `avecVocaux` : un vocal seul suffit aussi. */
export function joursRacontes(journal: Pick<Journal, 'day' | 'text'>[], files: TripFile[], avecVocaux = false): JourRaconte[] {
  const out = new Map<string, JourRaconte>();
  const jour = (day: string) => out.get(day) ?? out.set(day, { day, photos: [], vocaux: [], text: '' }).get(day)!;
  for (const f of files) if (f.owner_kind === 'day' && f.kind === 'photo') jour(f.owner_id).photos.push(f);
  if (avecVocaux) for (const f of files) if (estVocal(f)) jour(f.owner_id).vocaux.push(f);
  for (const j of journal) if (j.text.trim() && !jour(j.day).text) jour(j.day).text = j.text.trim();
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}
