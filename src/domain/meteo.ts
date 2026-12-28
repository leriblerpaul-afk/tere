import type { IconName } from '@/components/Icon';
import { STATIONS } from '@/content/climat';
import { ile } from '@/content/iles';
import { addDays, daysBetween, MOIS, plural } from '@/lib/dates';

/** Open-Meteo va jusqu'à 16 jours, aujourd'hui compris. */
export const HORIZON = 16;

export interface JourMeteo {
  day: string;
  code: number;
  max: number;
  min: number;
  /** Risque de pluie en %, s'il est donné. */
  pluie: number | null;
}

/** Codes météo de l'OMM, en mots simples. */
export function ciel(code: number): { mot: string; icon: IconName } {
  if (code >= 95) return { mot: 'orages', icon: 'storm' };
  if (code >= 80) return { mot: 'averses', icon: 'rain' };
  if (code >= 61) return { mot: 'pluie', icon: 'rain' };
  if (code >= 51) return { mot: 'petite pluie', icon: 'rain' };
  if (code >= 45) return { mot: 'brume', icon: 'cloud' };
  if (code === 3) return { mot: 'couvert', icon: 'cloud' };
  if (code === 2) return { mot: 'éclaircies', icon: 'cloud' };
  return { mot: 'soleil', icon: 'sun' };
}

/** Réponse d'Open-Meteo vers nos jours ; les jours incomplets sont laissés de côté. */
export function lirePrevision(json: unknown): JourMeteo[] {
  const d = (json as { daily?: Record<string, unknown[]> })?.daily;
  if (!d || !Array.isArray(d.time)) return [];
  const num = (k: string, i: number) => (typeof d[k]?.[i] === 'number' ? (d[k][i] as number) : null);
  return d.time.flatMap((day, i) => {
    const code = num('weather_code', i);
    const max = num('temperature_2m_max', i);
    const min = num('temperature_2m_min', i);
    return typeof day !== 'string' || code === null || max === null || min === null ? [] : [{ day, code, max: Math.round(max), min: Math.round(min), pluie: num('precipitation_probability_max', i) }];
  });
}

/** Vrai si une prévision peut exister pour au moins un de ces jours. */
export function previsible(from: string, to: string, today: string): boolean {
  return to >= today && daysBetween(today, from) < HORIZON;
}

export function phrase(j: JourMeteo): string {
  return `${j.max}°, ${ciel(j.code).mot}${j.pluie !== null ? `, pluie ${j.pluie} %` : ''}`;
}

const deg = (n: number) => String(n).replace('.', ',');

/** Ce qui est habituel à cette saison, d'après la station la plus proche. Null si on n'a pas de relevé. */
export function normale(island: string, from: string, to = from): { titre: string; texte: string; station: string } | null {
  const s = STATIONS[ile(island).archipel];
  if (!s) return null;
  // Le mois où l'on passe le plus de temps.
  const m = Number(addDays(from, Math.floor(daysBetween(from, to) / 2)).slice(5, 7)) - 1;
  const [min, max, , jours, mer] = s.mois[m];
  return {
    titre: `En ${MOIS[m]}, d’habitude`,
    texte: `De ${deg(min)} à ${deg(max)} °C, ${plural(jours, 'jour')} de pluie dans le mois${mer ? `, mer à ${deg(mer)} °C` : ''}.`,
    station: s.nom,
  };
}
