import { coalesceOutbox, LocalStore } from '../local';
import { SyncEngine } from '../sync';
import { FakeServer, memoryDb } from './support/helpers';

const COUPLE = 'c0000000-0000-0000-0000-000000000001';
const ALICE = 'a0000000-0000-0000-0000-00000000000a';
const BOB = 'b0000000-0000-0000-0000-00000000000b';

async function device(server: FakeServer, user: string) {
  const local = new LocalStore(memoryDb(), COUPLE, user);
  await local.migrate();
  const engine = new SyncEngine(local, server.remote());
  return { local, engine };
}

describe('synchro hors ligne', () => {
  it('garde les modifications hors ligne puis les envoie au retour du réseau', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    server.offline = true;

    await alice.local.save('tere_items', [{ id: 'w1', title: 'Canyoning', status: 'idee' }]);
    await alice.engine.sync();
    expect(alice.engine.state.status).toBe('offline');
    expect(alice.engine.state.pending).toBe(1);
    expect((await alice.local.query('tere_items'))[0].title).toBe('Canyoning');

    server.offline = false;
    await alice.engine.sync();
    expect(alice.engine.state.status).toBe('idle');
    expect(alice.engine.state.pending).toBe(0);
    const remote = server.table('tere_items').get('w1')!;
    expect(remote).toMatchObject({ title: 'Canyoning', couple_id: COUPLE, created_by: ALICE });
    // la version locale reprend l'horodatage officiel du serveur
    expect((await alice.local.get('tere_items', 'w1'))!.updated_at).toBe(remote.updated_at);
  });

  it('partage les données entre les deux téléphones', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    const bob = await device(server, BOB);

    await alice.local.save('tere_stages', [
      { id: 'e1', name: 'Moorea', island: 'moorea', arrive_on: '2028-05-04', depart_on: '2028-05-07', lat: -17.49 },
    ]);
    await alice.engine.sync();
    await bob.engine.sync();
    const seen = await bob.local.query('tere_stages');
    expect(seen.map((e) => e.name)).toEqual(['Moorea']);
    expect(seen[0].created_by).toBe(ALICE);
    expect(seen[0].lat).toBe(-17.49);
  });

  it('applique « dernière écriture gagnante »', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    const bob = await device(server, BOB);
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Kayak', status: 'idee' }]);
    await alice.engine.sync();
    await bob.engine.sync();

    await alice.local.save('tere_items', [{ id: 'w1', title: 'Kayak sur le Doubs' }]);
    await bob.local.save('tere_items', [{ id: 'w1', title: 'Kayak à Ornans' }]);
    await alice.engine.sync();
    await bob.engine.sync(); // Bob envoie en dernier : il gagne
    await alice.engine.sync();

    expect((await alice.local.get('tere_items', 'w1'))!.title).toBe('Kayak à Ornans');
    expect((await bob.local.get('tere_items', 'w1'))!.title).toBe('Kayak à Ornans');
    expect((await alice.local.get('tere_items', 'w1'))!.status).toBe('idee'); // champs non modifiés conservés
  });

  it("n'écrase jamais une modification locale pas encore envoyée", async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    const bob = await device(server, BOB);
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Poterie', status: 'idee' }]);
    await alice.engine.sync();
    await bob.engine.sync();

    await bob.local.save('tere_items', [{ id: 'w1', status: 'choisi' }]);
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Poterie à Besançon' }]);
    await alice.engine.sync();
    // Bob reçoit la version d'Alice alors que sa propre modification attend : il la garde.
    await bob.engine.pull(COUPLE);
    expect((await bob.local.get('tere_items', 'w1'))!.status).toBe('choisi');
  });

  it('propage les suppressions', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    const bob = await device(server, BOB);
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Karting', status: 'idee' }]);
    await alice.engine.sync();
    await bob.engine.sync();
    await bob.local.remove('tere_items', ['w1']);
    await bob.engine.sync();
    await alice.engine.sync();
    expect(await alice.local.query('tere_items')).toHaveLength(0);
    expect(server.table('tere_items').get('w1')!.deleted_at).toBeTruthy();
  });

  it('une ligne refusée par le serveur ne bloque pas les autres', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    server.rejectTitle = 'INTERDIT';
    await alice.local.save('tere_items', [
      { id: 'w1', title: 'Badminton', status: 'idee' },
      { id: 'w2', title: 'INTERDIT', status: 'idee' },
      { id: 'w3', title: 'Snorkeling', status: 'idee' },
    ]);
    await alice.engine.sync();
    expect([...server.table('tere_items').keys()].sort()).toEqual(['w1', 'w3']);
    expect(alice.engine.state.rejected).toBe(1);
    expect(alice.engine.state.pending).toBe(0);
  });

  it('pagine les gros volumes', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    const bob = await device(server, BOB);
    const many = Array.from({ length: 1200 }, (_, i) => ({ id: `e${i}`, name: `Étape ${i}`, island: 'moorea' }));
    for (let i = 0; i < many.length; i += 100) {
      await alice.local.save('tere_stages', many.slice(i, i + 100));
      await alice.engine.sync();
    }
    await bob.engine.sync();
    expect(await bob.local.query('tere_stages')).toHaveLength(1200);
  });
});

describe('coalesceOutbox', () => {
  it('garde la position de la 1re modification et le dernier contenu', () => {
    const groups = coalesceOutbox([
      { id: 1, table_name: 'tere_items', row_id: 'A', payload: '{"title":"v1"}' },
      { id: 2, table_name: 'tere_stages', row_id: 'B', payload: '{"stage_id":"A"}' },
      { id: 3, table_name: 'tere_items', row_id: 'A', payload: '{"title":"v2"}' },
    ]);
    expect(groups.map((g) => [g.table, g.rowId, g.payload, g.ids])).toEqual([
      ['tere_items', 'A', { title: 'v2' }, [1, 3]],
      ['tere_stages', 'B', { stage_id: 'A' }, [2]],
    ]);
  });
});

describe('nouvelle colonne pas encore créée sur Supabase', () => {
  it("envoie quand même l'élément, sans la colonne inconnue (aucune perte)", async () => {
    const server = new FakeServer();
    server.unknownColumns.set('tere_items', ['why']);
    const alice = await device(server, ALICE);
    await alice.local.save('tere_items', [{ id: 'e1', title: 'Snorkeling', why: 'Le corail' }]);
    await alice.engine.sync();
    expect(alice.engine.state).toMatchObject({ status: 'idle', rejected: 0, pending: 0 });
    expect(server.table('tere_items').get('e1')).toMatchObject({ title: 'Snorkeling' });
    expect(server.table('tere_items').get('e1')).not.toHaveProperty('why');
  });
});

describe('modification refusée par le serveur', () => {
  it('reste sur le téléphone et peut être renvoyée', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    server.rejectTitle = 'Lagon';
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Lagon' }]);
    await alice.engine.sync();
    expect((await alice.local.get('tere_items', 'w1'))!.title).toBe('Lagon');
    server.rejectTitle = null;
    await alice.local.retryRejected();
    await alice.engine.sync();
    expect(alice.engine.state).toMatchObject({ rejected: 0, pending: 0 });
    expect(server.table('tere_items').get('w1')).toMatchObject({ title: 'Lagon' });
  });
});

describe('dépense et parts', () => {
  it('voyagent dans la même ligne : jamais de dépense à moitié répartie', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    const bob = await device(server, BOB);
    const shares = [{ user: ALICE, cents: 51 }, { user: BOB, cents: 50 }];
    await alice.local.save('tere_expenses', [{ id: 'd1', title: 'Baguette', eur_cents: 101, shares }]);
    await alice.engine.sync();
    await bob.engine.sync();
    expect((await bob.local.get('tere_expenses', 'd1'))!.shares).toEqual(shares);
  });
});

describe('temps réel', () => {
  it('ignore un message en retard qui ferait revenir une ancienne version', async () => {
    const server = new FakeServer();
    const alice = await device(server, ALICE);
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Ancien' }]);
    await alice.engine.sync();
    const old = { ...server.table('tere_items').get('w1')! };
    await alice.local.save('tere_items', [{ id: 'w1', title: 'Nouveau' }]);
    await alice.engine.sync();
    await alice.engine.applyRealtime('tere_items', old);
    expect((await alice.local.get('tere_items', 'w1'))!.title).toBe('Nouveau');
  });
});

describe('base locale d’une version précédente', () => {
  it('ajoute les nouvelles colonnes sans toucher aux données', async () => {
    const db = memoryDb();
    await db.exec(`CREATE TABLE tere_items (id TEXT PRIMARY KEY NOT NULL, couple_id TEXT, title TEXT, starts_at TEXT, deleted_at TEXT)`);
    await db.run(`INSERT INTO tere_items (id, couple_id, title) VALUES ('old', ?, 'Marché')`, [COUPLE]);
    const local = new LocalStore(db, COUPLE, ALICE);
    await local.migrate();
    expect(await local.get('tere_items', 'old')).toMatchObject({ title: 'Marché', why: null });
    await local.save('tere_items', [{ id: 'old', why: 'Les fruits' }]);
    expect(await local.get('tere_items', 'old')).toMatchObject({ title: 'Marché', why: 'Les fruits' });
  });
});
