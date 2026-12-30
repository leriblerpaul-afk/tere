import { ASTUCES, type Astuce, type ThemeAstuces } from '@/content/astuces';
import { ile, ILES } from '@/content/iles';

/** Vrai si l'astuce vaut pour au moins une île du voyage. Sans étape, tout est montré. */
export const concerne = (a: Astuce, islands: string[]) => !a.ou || !islands.length || islands.some((x) => x === a.ou || ile(x).archipel === a.ou);

/** Les astuces du voyage, thème par thème, et combien concernent des îles où l'on ne va pas. */
export function astucesDuVoyage(islands: string[], theme: string | null, tout = false): { themes: ThemeAstuces[]; ailleurs: number } {
  const choisis = ASTUCES.filter((t) => !theme || t.id === theme);
  const themes = choisis.map((t) => ({ ...t, astuces: tout ? t.astuces : t.astuces.filter((a) => concerne(a, islands)) })).filter((t) => t.astuces.length);
  const ailleurs = choisis.flatMap((t) => t.astuces).filter((a) => !concerne(a, islands)).length;
  return { themes, ailleurs };
}

export const lieu = (ou: string) => ILES.find((x) => x.id === ou)?.nom ?? ou;
