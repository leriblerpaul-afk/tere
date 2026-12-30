import { ASTUCES, ESSENTIEL } from '@/content/astuces';
import { ILES } from '@/content/iles';

import { astucesDuVoyage } from '../astuces';

const toutes = ASTUCES.flatMap((t) => t.astuces);

describe('astuces', () => {
  it('ont toutes une source, un titre unique et un texte court', () => {
    expect(new Set(toutes.map((a) => a.titre)).size).toBe(toutes.length);
    for (const a of toutes) {
      expect(a.sources.length).toBeGreaterThan(0);
      for (const s of a.sources) expect(s.url).toMatch(/^https?:\/\//);
      expect(a.texte.length).toBeLessThanOrEqual(280);
      if (a.ou) expect(ILES.some((i) => i.id === a.ou || i.archipel === a.ou)).toBe(true);
    }
  });

  it('respectent la typographie : apostrophe courbe, ʻeta, pas de tiret long', () => {
    for (const x of [...ESSENTIEL, ...toutes.flatMap((a) => [a.titre, a.texte])]) expect(x).not.toMatch(/['‘—–]/);
  });

  it('se limitent aux îles du voyage, sans rien cacher', () => {
    const titres = (r: ReturnType<typeof astucesDuVoyage>) => r.themes.flatMap((t) => t.astuces.map((a) => a.titre));
    const societe = astucesDuVoyage(['tahiti', 'moorea'], null);
    expect(titres(societe)).toContain('Le marché de Papeete, c’est le dimanche à l’aube');
    expect(titres(societe)).not.toContain('Aux Marquises, c’est en plein jour');
    expect(societe.ailleurs + titres(societe).length).toBe(toutes.length);
    expect(titres(astucesDuVoyage(['tikehau'], null))).toEqual(expect.arrayContaining(['Sur un atoll, prends la demi-pension', 'À Tikehau, les courses se font le matin']));
    expect(titres(astucesDuVoyage(['tahiti'], null, true))).toHaveLength(toutes.length);
    expect(titres(astucesDuVoyage([], null))).toHaveLength(toutes.length);
    expect(astucesDuVoyage([], 'nonos').themes.map((t) => t.id)).toEqual(['nonos']);
  });
});
