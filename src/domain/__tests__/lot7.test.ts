import { ILES } from '@/content/iles';
import { motDuJour, SITUATIONS, SOURCES_REO } from '@/content/mots';
import { addDays } from '@/lib/dates';
import { lireCommons, sansHtml } from '@/lib/commons';

import { estIdentite, etat } from '../documents';
import { ciel, lirePrevision, normale, phrase, previsible } from '../meteo';

describe('météo', () => {
  it('lit la prévision et écarte les jours incomplets', () => {
    const j = lirePrevision({ daily: { time: ['2028-05-06', '2028-05-07'], weather_code: [80, null], temperature_2m_max: [28.6, 29], temperature_2m_min: [23.2, 23], precipitation_probability_max: [40, 10] } });
    expect(j).toEqual([{ day: '2028-05-06', code: 80, max: 29, min: 23, pluie: 40 }]);
    expect(phrase(j[0])).toBe('29°, averses, pluie 40 %');
    expect(lirePrevision({ error: true })).toEqual([]);
    expect(lirePrevision(null)).toEqual([]);
  });
  it('ne parle de prévision que dans les 16 jours', () => {
    expect(previsible('2028-05-16', '2028-05-20', '2028-05-01')).toBe(true);
    expect(previsible('2028-05-17', '2028-05-20', '2028-05-01')).toBe(false);
    expect(previsible('2028-04-20', '2028-04-30', '2028-05-01')).toBe(false);
  });
  it('donne les normales du mois où l’on reste le plus, et rien pour les Gambier', () => {
    expect(normale('moorea', '2028-04-29', '2028-05-10')).toEqual({ titre: 'En mai, d’habitude', texte: 'De 23 à 31 °C, 11 jours de pluie dans le mois, mer à 28 °C.', station: 'Papeete' });
    expect(normale('rangiroa', '2028-05-10')?.texte).toBe('De 26 à 30,5 °C, 11 jours de pluie dans le mois.');
    expect(normale('mangareva', '2028-05-10')).toBeNull();
    for (const i of ILES.filter((x) => x.archipel !== 'Gambier')) for (let m = 1; m <= 12; m++) expect(normale(i.id, `2028-${String(m).padStart(2, '0')}-15`)).not.toBeNull();
  });
  it('nomme tous les temps', () => {
    expect([0, 1, 2, 3, 45, 51, 61, 80, 95].map((x) => ciel(x).mot)).toEqual(['soleil', 'soleil', 'éclaircies', 'couvert', 'brume', 'petite pluie', 'pluie', 'averses', 'orages']);
  });
});

describe('photos de Wikimedia Commons', () => {
  const page = (o: object, meta: object = { Artist: { value: '<a href="//x">Ana&nbsp;&amp; Bo</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } }) => ({ title: 'File:Baie_de_Cook.jpg', imageinfo: [{ thumburl: 'https://x/t.jpg', descriptionurl: 'https://x/p', mime: 'image/jpeg', extmetadata: meta, ...o }] });
  it('garde l’auteur, la licence et la page', () => {
    expect(lireCommons({ query: { pages: { 1: page({}) } } })[0]).toMatchObject({ legende: 'Baie de Cook', credit: { auteur: 'Ana & Bo', licence: 'CC BY-SA 4.0', url: 'https://x/p' } });
  });
  it('écarte ce qui n’a pas de licence ou n’est pas une photo', () => {
    expect(lireCommons({ query: { pages: { 1: page({}, {}), 2: page({ mime: 'application/pdf' }) } } })).toEqual([]);
    expect(lireCommons({})).toEqual([]);
  });
  it('retire tout HTML', () => expect(sansHtml('<style>a{}</style><b>A</b>&#233;')).toBe('A é'));
});

describe('documents', () => {
  it('reconnaît une pièce d’identité à son nom', () => {
    for (const n of ['Passeport Alice', 'PASSPORT.pdf', 'carte d’identité', 'ESTA', 'cni recto', 'Permis']) expect(estIdentite(n)).toBe(true);
    for (const n of ['Billet de ferry', 'Voucher pension', 'Assurance', 'Visage du lagon', 'Restaurant']) expect(estIdentite(n)).toBe(false);
  });
  it('dit où se trouve le document', () => {
    expect(etat({ private: true, pending: false, failed: false }, true)).toBe('Uniquement sur ce téléphone');
    expect(etat({ private: false, pending: false, failed: false }, false)).toBe('Pas encore sur ce téléphone');
  });
});

describe('mots du voyage', () => {
  it('chaque phrase a une source connue', () => {
    const all = SITUATIONS.flatMap((s) => s.phrases);
    expect(all.length).toBe(85);
    for (const p of all) {
      expect(p.sources.length).toBeGreaterThan(0);
      for (const s of p.sources) expect(SOURCES_REO[s.src]).toBeDefined();
    }
  });
  it('change de mot chaque jour', () => {
    expect(motDuJour('2028-05-04')).not.toBe(motDuJour(addDays('2028-05-04', 1)));
    expect(motDuJour('2028-05-04')).toBe(motDuJour('2028-05-04'));
  });
});
