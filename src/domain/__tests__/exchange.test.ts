import { readFileSync } from 'fs';

import type { Item, Stage, Task, Trip } from '@/data/tables';

import example from '../exemple-import.json';
import { batchesFor, exportForClaude, previewImport, type Existing } from '../exchange';

const ctx = { tripId: '10000000-0000-4000-8000-000000000001', me: 'moi-id', partner: 'elle-id' };
const none: Existing = { stages: [], items: [], tasks: [] };
const text = JSON.stringify(example);

/** Applique les lignes cochées, comme la base locale (fusion par identifiant). */
function apply(ex: Existing, src: string, c = ctx, all = false): Existing {
  const p = previewImport(src, ex, c);
  const out = { stages: [...ex.stages], items: [...ex.items], tasks: [...ex.tasks] } as unknown as Record<string, Record<string, unknown>[]>;
  const key = { tere_stages: 'stages', tere_items: 'items', tere_tasks: 'tasks' } as const;
  for (const b of batchesFor(p.rows, new Set(p.rows.filter((r) => all || r.checked).map((r) => r.id)))) {
    for (const r of b.rows) {
      const list = out[key[b.table]];
      const k = list.findIndex((x) => x.id === r.id);
      if (k >= 0) list[k] = { ...list[k], ...r };
      else list.push({ deleted_at: null, booking_ref: null, ...r });
    }
  }
  return out as unknown as Existing;
}

describe('import', () => {
  it('lit l’exemple de la documentation sans avertissement', () => {
    const p = previewImport(text, none, ctx);
    expect(p.error).toBeNull();
    expect(p.warnings).toEqual([]);
    expect(p.rows).toHaveLength(7);
    expect(p.rows.every((r) => r.state === 'nouveau' && r.checked)).toBe(true);
    const ex = apply(none, text);
    expect(ex.items.find((i) => i.ref === 'moorea-exemple')).toMatchObject({ price_minor: 12000, price_basis: 'par_personne', starts_at: '2028-05-05T08:00', stage_id: ex.stages[0].id });
    expect(ex.items.find((i) => i.ref === 'vol-moorea-fakarava')).toMatchObject({ price_minor: 8420, price_currency: 'EUR' });
    expect(ex.items.find((i) => i.ref === 'table-exemple')).toMatchObject({ status: 'idee' });
    expect(ex.items.find((i) => i.ref === 'table-exemple')!.starts_at).toBeUndefined();
  });
  it('la documentation contient bien cet exemple', () => {
    const doc = readFileSync('docs/FORMAT-IMPORT.md', 'utf8');
    const block = /```json\n([\s\S]*?)```/.exec(doc)![1];
    expect(JSON.parse(block)).toEqual(example);
  });
  it('rejoué deux fois : rien de nouveau, aucun doublon', () => {
    const once = apply(none, text);
    const p = previewImport(text, once, ctx);
    expect(p.rows.every((r) => r.state === 'inchange' && !r.checked)).toBe(true);
    const twice = apply(once, text, ctx, true);
    expect([twice.stages.length, twice.items.length, twice.tasks.length]).toEqual([2, 4, 1]);
  });
  it('importé par chacun sur son téléphone : mêmes identifiants', () => {
    const his = previewImport(text, none, ctx);
    const hers = previewImport(text, none, { ...ctx, me: 'elle-id', partner: 'moi-id' });
    expect(hers.rows.map((r) => r.id)).toEqual(his.rows.map((r) => r.id));
  });
  it('une ligne modifiée à la main est décochée, les autres mises à jour', () => {
    const ex = apply(none, text);
    const k = ex.items.findIndex((i) => i.ref === 'moorea-pension');
    ex.items[k] = { ...ex.items[k], status: 'reserve' };
    const next = JSON.parse(text);
    next.elements[0].prix.montant = 16000;
    next.elements[1].titre = 'Nouveau titre';
    const p = previewImport(JSON.stringify(next), ex, ctx);
    expect(p.rows.find((r) => r.ref === 'moorea-pension')).toMatchObject({ state: 'modifie', handEdited: true, checked: false });
    expect(p.rows.find((r) => r.ref === 'moorea-exemple')).toMatchObject({ state: 'modifie', handEdited: false, checked: true, changes: ['titre'] });
  });
  it('null ou absent n’efface jamais une information saisie', () => {
    const ex = apply(none, text);
    const k = ex.items.findIndex((i) => i.ref === 'moorea-exemple');
    ex.items[k] = { ...ex.items[k], phone: '+689 00 00 00 00' };
    expect(apply(ex, text, ctx, true).items[k].phone).toBe('+689 00 00 00 00');
  });
  it('champs inconnus et valeurs fausses : avertissement, jamais un blocage', () => {
    const p = previewImport(
      JSON.stringify({
        format: 'tere-voyage/1',
        surprise: 1,
        etapes: [{ ref: 'x', ile: 'Atlantide', arrivee: '2028-05-04', depart: '2028-05-05', meteo: 'beau' }, { ref: 'y', ile: 'moorea', arrivee: 'demain', depart: '2028-05-05' }, 'texte'],
        elements: [
          { ref: 'e', type: 'activité', titre: 'Kayak', debut: '2028-05-31T25:00', url: 'javascript:alert(1)', etape: 'perdue', prix: { montant: 5, monnaie: 'BTC' } },
          { ref: 'e', type: 'repas', titre: 'Doublon' },
          { ref: 'f', type: 'danse', titre: 'Heiva' },
        ],
        taches: [{ ref: 't', theme: 'papiers', titre: 'Ok', qui: 'moi' }],
      }),
      none,
      ctx,
    );
    expect(p.error).toBeNull();
    expect(p.rows.map((r) => r.ref)).toEqual(['x', 'e', 't']);
    expect(p.rows[1].patch).not.toHaveProperty('url');
    expect(p.rows[1].patch).not.toHaveProperty('starts_at');
    expect(p.rows[2].patch).toMatchObject({ assignee: 'moi-id' });
    expect(p.warnings.join('\n')).toMatch(/surprise.*\n[\s\S]*|meteo/);
    expect(p.warnings.length).toBeGreaterThanOrEqual(9);
  });
  it('accepte le texte de Claude autour du bloc, refuse clairement le reste', () => {
    expect(previewImport('Voici votre voyage :\n```json\n' + text + '\n```\nBon voyage !', none, ctx).rows).toHaveLength(7);
    expect(previewImport(text.slice(0, -40), none, ctx).error).toMatch(/JSON complet/);
    expect(previewImport('{"format":"autre/2"}', none, ctx).error).toMatch(/autre\/2/);
    expect(previewImport('', none, ctx).error).toBeTruthy();
  });
  it('une étape nouvelle décochée ne laisse pas d’élément orphelin', () => {
    const p = previewImport(text, none, ctx);
    const b = batchesFor(p.rows, new Set(p.rows.filter((r) => r.table === 'tere_items').map((r) => r.id)));
    expect(b).toHaveLength(1);
    expect(b[0].rows.every((r) => r.stage_id === null || r.stage_id === undefined)).toBe(true);
  });
});

describe('copier pour Claude', () => {
  it('se réimporte sans changement et ne contient ni référence de réservation ni fuseau perdu', () => {
    const ex = apply(none, text);
    ex.items[0] = { ...ex.items[0], booking_ref: 'SECRET-42' };
    ex.items[2] = { ...ex.items[2], end_tz: 'Pacific/Marquesas', import_base: { ...(ex.items[2].import_base as object), end_tz: 'Pacific/Marquesas' } } as Item;
    const full = <T,>(l: T[]) => l;
    const out = JSON.stringify(exportForClaude({} as Trip, full<Stage>(ex.stages), full<Item>(ex.items), full<Task>(ex.tasks), ctx));
    expect(out).not.toContain('SECRET');
    const p = previewImport(out, ex, ctx);
    expect(p.warnings).toEqual([]);
    expect(p.rows.filter((r) => r.state !== 'inchange')).toEqual([]);
  });
});
