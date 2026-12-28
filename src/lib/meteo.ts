import { useEffect, useState } from 'react';

import { ile } from '@/content/iles';
import { HORIZON, lirePrevision, type JourMeteo } from '@/domain/meteo';

import { Storage } from './kv';

export const METEO_CREDIT = { titre: 'Météo Open-Meteo.com (CC BY 4.0)', url: 'https://open-meteo.com/' };
const FRAIS = 3 * 3_600_000;

interface Reserve {
  at: number;
  jours: JourMeteo[];
}
const cle = (island: string) => `tere.meteo.${island}`;

export function meteoGardee(island: string): Reserve | null {
  try {
    return JSON.parse(Storage.getItemSync(cle(island)) ?? 'null') as Reserve | null;
  } catch {
    return null;
  }
}

/** Prévision d'une île, gardée pour le hors ligne. On n'envoie que le centre de l'île, jamais votre adresse. */
export async function chargerMeteo(island: string, force = false): Promise<Reserve | null> {
  const old = meteoGardee(island);
  if (old && !force && Date.now() - old.at < FRAIS) return old;
  const p = ile(island);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=${encodeURIComponent(p.tz)}&forecast_days=${HORIZON}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Météo indisponible (${res.status})`);
  const jours = lirePrevision(await res.json());
  if (!jours.length) return old;
  const r = { at: Date.now(), jours };
  Storage.setItemSync(cle(island), JSON.stringify(r));
  return r;
}

/** `actif` : seulement quand les dates sont assez proches pour une vraie prévision. */
export function useMeteo(island: string, actif: boolean): Reserve | null {
  const [r, setR] = useState<{ island: string; v: Reserve } | null>(null);
  useEffect(() => {
    if (!actif) return;
    let alive = true;
    chargerMeteo(island)
      .then((v) => alive && v && setR({ island, v }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [island, actif]);
  if (!actif) return null;
  return r?.island === island ? r.v : meteoGardee(island);
}
