import type { LocalFile } from '@/data/files';

import { storeAudio } from './files.web';

/** Une minute, pas plus : de quoi garder une soirée sans remplir l'espace gratuit (environ 350 Ko). */
export const DUREE_MAX = 60;
const DEBIT = 48_000;
/** iPhone enregistre en mp4 ; les autres savent souvent le faire aussi, et tout le monde sait le lire. */
const FORMATS = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];

export const VOCAL_POSSIBLE = (): boolean => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export interface Prise {
  finir: () => Promise<{ fichier: LocalFile; secondes: number } | null>;
  annuler: () => void;
}

export async function enregistrer(): Promise<Prise> {
  let flux: MediaStream;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    throw new Error((e as Error).name === 'NotAllowedError' ? 'Le micro est bloqué. Autorise-le pour Tere dans les réglages de ton téléphone, puis réessaie.' : 'Le micro ne répond pas. Réessaie dans un instant.', { cause: e });
  }
  const lacher = () => flux.getTracks().forEach((t) => t.stop());
  const format = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
  let prise: MediaRecorder;
  try {
    prise = new MediaRecorder(flux, { ...(format ? { mimeType: format } : {}), audioBitsPerSecond: DEBIT });
  } catch (e) {
    lacher();
    throw new Error('Ce téléphone ne sait pas enregistrer un vocal ici.', { cause: e });
  }
  const morceaux: Blob[] = [];
  prise.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const debut = performance.now();
  let duree = 0;
  // Un appel entrant peut couper le micro : ce qui a été dit jusque-là est gardé.
  const fini = new Promise<void>((ok) => {
    prise.onstop = () => {
      duree = performance.now() - debut;
      lacher();
      ok();
    };
  });
  prise.start(1000);
  const stop = () => prise.state !== 'inactive' && prise.stop();
  return {
    async finir() {
      stop();
      await fini;
      const secondes = Math.min(DUREE_MAX, Math.max(1, Math.round(duree / 1000)));
      const mime = (prise.mimeType || format || 'audio/mp4').split(';')[0];
      if (!morceaux.length) return null;
      return { fichier: await storeAudio(new Blob(morceaux), mime, `Vocal, ${secondes} s`), secondes };
    },
    annuler: stop,
  };
}

export interface Lecture {
  arreter: () => void;
}
export async function ecouter(uri: string, fin: () => void): Promise<Lecture> {
  const son = new Audio(uri);
  son.onended = fin;
  son.onerror = fin;
  try {
    await son.play();
  } catch (e) {
    // iPhone refuse de lire un son qui a mis trop longtemps à arriver après le toucher.
    throw new Error((e as Error).name === 'NotAllowedError' ? 'Le vocal est arrivé. Touche-le encore une fois pour l’écouter.' : 'Ce vocal ne se lit pas sur ce téléphone.', { cause: e });
  }
  return { arreter: () => son.pause() };
}
