import { ILES } from '@/content/iles';
import type { Item, Stage } from '@/data/tables';

import { boiteIle, borner, cadrer, courbe, formes, K_MAX, marques, projeter, REGIONS, touche, troncons, versEcran, vueDuVoyage } from '../carte';

const etape = (island: string, a: string, d: string, id = island) => ({ id, island, name: island, arrive_on: a, depart_on: d, lat: null, lng: null }) as unknown as Stage;
const stages = [etape('tahiti', '2028-05-04', '2028-05-06'), etape('moorea', '2028-05-06', '2028-05-10'), etape('fakarava', '2028-05-10', '2028-05-14')];

it('chaque île proposée a de vrais contours, à sa place', () => {
  for (const i of ILES) {
    expect([i.id, formes().some((f) => f.ile === i.id && f.sorte === 'terre')]).toEqual([i.id, true]);
    const p = projeter(i.lat, i.lng);
    const b = boiteIle(i.id);
    expect(touche(b, { x0: p.x - 25, y0: p.y - 25, x1: p.x + 25, y1: p.y + 25 })).toBe(true);
  }
  expect(formes().length).toBeLessThan(80);
});
it('le cadrage garde tout le voyage à l’écran', () => {
  const v = vueDuVoyage(stages, 360, 600);
  for (const s of stages) {
    const p = versEcran(projeter(ILES.find((i) => i.id === s.island)!.lat, ILES.find((i) => i.id === s.island)!.lng), v, 360, 600);
    expect(p.x).toBeGreaterThan(20);
    expect(p.x).toBeLessThan(340);
  }
  expect(borner({ x: 0, y: 0, k: 9999 }).k).toBe(K_MAX);
});
it('les médaillons ne se couvrent jamais, à aucune échelle', () => {
  for (const r of REGIONS) {
    const m = marques(stages, cadrer(r.boite, 360, 600), 360, 600);
    for (let a = 0; a < m.length; a++) for (let b = a + 1; b < m.length; b++) expect(Math.hypot(m[a].at.x - m[b].at.x, m[a].at.y - m[b].at.y)).toBeGreaterThanOrEqual(44);
  }
});
it('avion, bateau, ou inconnu quand rien n’est saisi', () => {
  const vol = { id: 'v', type: 'transport', title: 'Vol', starts_at: '2028-05-10T10:00', details: { mode: 'avion' } } as unknown as Item;
  const ferry = { id: 'f', type: 'transport', title: 'Ferry', starts_at: '2028-05-06T09:00', details: { mode: 'ferry' } } as unknown as Item;
  expect(troncons(stages, [vol, ferry]).map((t) => t.mode)).toEqual(['bateau', 'avion']);
  expect(troncons(stages, []).map((t) => t.mode)).toEqual(['inconnu', 'inconnu']);
  const c = courbe({ x: 0, y: 0 }, { x: 10, y: 0 }, 'avion');
  expect(c[0]).toEqual({ x: 0, y: 0 });
  expect(c.at(-1)).toEqual({ x: 10, y: 0 });
  expect(c[12].y).not.toBe(0);
});
