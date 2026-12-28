/** Parcours complets dans un vrai navigateur. Voir e2e/README.md. */
import assert from 'node:assert/strict';

import { capture, choisirDate, chromium, ouvrir } from './outils.mjs';
import { arreter, demarrer, PERSONNES, sql, vider } from './serveur.mjs';

const { alice, bob } = PERSONNES;
const VOYAGE = { 'Départ de la maison': '2028-05-03', 'Arrivée à Tahiti': '2028-05-04', 'Départ de Tahiti': '2028-05-22', 'Retour à la maison': '2028-05-24' };

async function creerVoyage(page) {
  await page.getByText('Quand partez-vous ?').waitFor();
  for (const [label, valeur] of Object.entries(VOYAGE)) await choisirDate(page, label, valeur);
  await page.getByRole('button', { name: 'Commencer le voyage' }).click();
  await page.getByRole('tab', { name: 'Itinéraire' }).waitFor();
}
/** Attend qu'une condition devienne vraie sans figer de durée. */
async function jusqua(condition, quoi, ms = 8000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await condition()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Trop long : ${quoi}`);
}

/** Une île, un écart par rapport aux 3 nuits proposées, terminé. */
async function ajouterEtape(page, ile, ecart, image) {
  await page.getByRole('button', { name: 'Ajouter une étape' }).click();
  await page.getByRole('radio', { name: new RegExp(`^${ile},`) }).click();
  for (let k = 0; k < Math.abs(ecart); k++) await page.getByRole('button', { name: ecart > 0 ? 'Nuits : plus' : 'Nuits : moins' }).click();
  if (image) await capture(page, image);
  await page.getByRole('button', { name: 'Ajouter l’étape' }).click();
  await page.getByRole('button', { name: new RegExp(`^${ile}, `) }).waitFor();
}

/** Voyage fictif déjà rempli, écrit comme le ferait l'app. */
async function semer() {
  const [{ couple_id: c }] = await sql('select couple_id from profiles where id = $1', [alice.id]);
  const u = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  await sql(`insert into tere_trips (id, couple_id, title, leave_on, start_on, end_on, home_on) values ($1, $2, 'Polynésie', '2028-05-03', '2028-05-04', '2028-05-22', '2028-05-24')`, [u(1), c]);
  for (const [k, ile, nom, lieu, de, a] of [[10, 'tahiti', 'Tahiti', 'Papeete', '04', '06'], [11, 'moorea', 'Moʻorea', 'Baie de Cook', '06', '10'], [12, 'fakarava', 'Fakarava', 'Rotoava', '10', '14']])
    await sql(`insert into tere_stages (id, couple_id, trip_id, island, name, place, arrive_on, depart_on) values ($1,$2,$3,$4,$5,$6,$7,$8)`, [u(k), c, u(1), ile, nom, lieu, `2028-05-${de}`, `2028-05-${a}`]);
  const el = (k, type, titre, debut, fin, statut, prix, base, details, etape) => sql(`insert into tere_items (id, couple_id, trip_id, stage_id, type, title, starts_at, ends_at, tz, status, price_minor, price_currency, price_basis, details) values ($1,$2,$3,$4,$5,$6,$7,$8,'Pacific/Tahiti',$9,$10,$11,$12,$13)`, [u(k), c, u(1), etape ? u(etape) : null, type, titre, debut, fin, statut, prix, prix ? 'XPF' : null, prix ? base : null, details]);
  await el(20, 'hebergement', 'Chambre d’exemple', '2028-05-04', '2028-05-06', 'paye', 11000, 'par_nuit', null, 10);
  await el(21, 'transport', 'Ferry d’exemple', '2028-05-06T09:00', '2028-05-06T09:40', 'reserve', 1100, 'par_personne', { mode: 'ferry', de: 'Papeete', vers: 'Moʻorea' }, 11);
  await el(22, 'hebergement', 'Pension d’exemple', '2028-05-06', '2028-05-10', 'reserve', 14500, 'par_nuit', null, 11);
  await el(23, 'activite', 'Tour du lagon', '2028-05-07T09:00', '2028-05-07T12:30', 'choisi', 9000, 'par_personne', null, 11);
  await el(24, 'transport', 'Vol d’exemple', '2028-05-10T10:15', '2028-05-10T12:05', 'choisi', 32000, 'par_personne', { mode: 'avion', de: 'Moʻorea', vers: 'Fakarava' }, 12);
  return { u, c, el };
}

const parcours = {
  async 'premier lancement'(b) {
    const a = await ouvrir(b, alice);
    await a.getByText('Quand partez-vous ?').waitFor();
    await capture(a, 'lot1-bienvenue');
    await creerVoyage(a);
    await jusqua(async () => (await sql('select 1 from tere_trips')).length === 1, 'voyage enregistré sur le serveur');
    // Bob ne ressaisit rien : même espace, même voyage.
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    await p.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await p.getByLabel(/^Documents, infos/).click();
    await p.getByText('Réglages').click();
    await p.getByText('jeudi 4 mai 2028').waitFor();
    await capture(p, 'lot1-reglages-nuit');
    return [a, p];
  },

  async 'hors ligne'(b) {
    const a = await ouvrir(b, alice);
    await creerVoyage(a);
    await jusqua(() => a.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'réserve hors ligne prête', 20000);
    await a.reload();
    await a.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await a.context().setOffline(true);
    // Un écran jamais ouvert, après rechargement complet, sans réseau.
    await a.reload();
    await a.getByLabel(/^Documents, infos/).click();
    await a.getByText('Réglages').click();
    await a.getByRole('button', { name: 'Modifier les dates' }).click();
    await choisirDate(a, 'Retour à la maison', '2028-05-25');
    await a.getByRole('button', { name: 'Enregistrer' }).click();
    await a.getByText(/Retour à la maison : jeudi 25 mai/).waitFor();
    await a.close({ runBeforeUnload: true });
    const a2 = await a.context().newPage();
    a2.erreurs = [];
    await a2.goto(process.env.APP ?? 'http://localhost:8099/reglages');
    await a2.getByText(/Retour à la maison : jeudi 25 mai/).waitFor();
    assert.equal((await sql('select home_on from tere_trips'))[0].home_on, '2028-05-24', 'rien n’est parti sans réseau');
    await a2.context().setOffline(false);
    await jusqua(async () => (await sql('select home_on from tere_trips'))[0].home_on === '2028-05-25', 'modification envoyée au retour du réseau', 20000);
    return [a2];
  },

  async 'etape et journée à deux'(b) {
    const a = await ouvrir(b, alice, { format: 'petit' });
    await creerVoyage(a);
    await a.getByText('Par où commence-t-on ?').waitFor();
    await capture(a, 'lot2-vide');
    const p = await ouvrir(b, bob, { theme: 'dark' });
    await p.getByRole('tab', { name: 'Itinéraire' }).waitFor();

    // Une étape en moins de 15 secondes : île, nuits, ajouter.
    const debut = Date.now();
    await ajouterEtape(a, 'Tahiti', -1);
    assert.ok(Date.now() - debut < 15000, 'ajout trop long');
    await p.getByRole('button', { name: /^Tahiti, 4 au 6 mai/ }).waitFor(); // apparaît chez Bob, sans rien faire
    await ajouterEtape(p, 'Moʻorea', 1);
    await a.getByRole('button', { name: /^Moʻorea, 6 au 10 mai, 4 nuits/ }).waitFor();
    await ajouterEtape(a, 'Fakarava', 0, 'lot2-nouvelle-etape');

    // Une journée : un hébergement réservé puis une activité.
    await a.getByRole('button', { name: /^Moʻorea, 6 au 10/ }).click();
    await a.getByRole('button', { name: 'Ajouter l’hébergement' }).click();
    await a.getByLabel('Titre').fill('Pension d’exemple');
    await a.getByLabel('Prix').fill('14500');
    await a.getByRole('button', { name: 'Plus de détails' }).click();
    await a.getByRole('radio', { name: 'Réservé' }).click();
    await a.getByLabel('Lieu').fill('Baie de Cook');
    await capture(a, 'lot2-formulaire');
    await a.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await a.getByRole('button', { name: /^Hébergement : Pension d’exemple/ }).first().waitFor();
    await a.getByRole('button', { name: 'Ajouter le 7 mai' }).click();
    await a.getByLabel('Titre').fill('Tour du lagon');
    await a.getByLabel('Début', { exact: true }).fill('09:00');
    await a.getByLabel('Fin', { exact: true }).fill('12:30');
    await a.getByLabel('Prix').fill('9000');
    await a.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await a.getByRole('button', { name: /^Activité : Tour du lagon/ }).waitFor();
    await capture(a, 'lot2-etape');
    await a.getByRole('button', { name: /^Activité : Tour du lagon/ }).click();
    await a.getByText('9 h à 12 h 30, 3 h 30').waitFor();
    await capture(a, 'lot2-element');
    await a.goBack();

    // Bob allonge Tahiti : Moʻorea est réservée, elle ne bouge pas et il est prévenu.
    await p.getByRole('button', { name: /^Tahiti, 4 au 6 mai/ }).click();
    await p.getByRole('button', { name: 'Nuits : plus' }).click();
    await p.getByText('Moʻorea est déjà réservée').waitFor();
    await capture(p, 'lot2-conflit-nuit');
    await p.getByRole('button', { name: 'OK', exact: true }).click();
    await p.getByRole('button', { name: 'Nuits : moins' }).click();
    await p.getByRole('button', { name: 'Retour' }).click();
    await p.getByRole('button', { name: /points? à vérifier/ }).click();
    await capture(p, 'lot2-itineraire-nuit');
    await a.getByRole('button', { name: 'Retour' }).click();
    await capture(a, 'lot2-itineraire');

    // Réordonner avec les flèches : Fakarava passe avant Moʻorea réservée, les dates le disent.
    await a.getByRole('button', { name: 'Changer l’ordre' }).click();
    await a.getByRole('button', { name: 'Monter Fakarava' }).click();
    await a.getByText('Moʻorea est déjà réservée').waitFor();
    await capture(a, 'lot2-ordre');
    assert.equal(await a.getByRole('button', { name: 'Enregistrer cet ordre' }).isDisabled(), true);
    await a.getByRole('button', { name: 'Fermer' }).click();
    const s = await sql(`select name, arrive_on, depart_on from tere_stages order by arrive_on`);
    assert.deepEqual(s.map((x) => [x.name, x.arrive_on, x.depart_on]), [['Tahiti', '2028-05-04', '2028-05-06'], ['Moʻorea', '2028-05-06', '2028-05-10'], ['Fakarava', '2028-05-10', '2028-05-13']]);
    return [a, p];
  },

  async 'glisser une étape'(b) {
    const a = await ouvrir(b, alice, { animations: true });
    await creerVoyage(a);
    for (const [n, d] of [['Tahiti', -1], ['Huahine', 0]]) await ajouterEtape(a, n, d);
    await a.getByRole('button', { name: 'Changer l’ordre' }).click();
    const haut = await a.getByRole('button', { name: 'Descendre Tahiti' }).boundingBox();
    const x = haut.x + haut.width + 24;
    const y = haut.y + haut.height / 2;
    const cdp = await a.context().newCDPSession(a);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let k = 1; k <= 12; k++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + k * 8 }] });
      await a.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await a.getByText('7 au 9 mai').waitFor();
    await a.getByRole('button', { name: 'Enregistrer cet ordre' }).click();
    await jusqua(async () => (await sql(`select name from tere_stages order by arrive_on`)).map((r) => r.name).join() === 'Huahine,Tahiti', 'nouvel ordre enregistré');
    return [a];
  },

  async 'pendant le voyage'(b) {
    await semer();
    const pages = [];
    for (const [nom, heure, theme] of [['aube', '2028-05-07T16:10:00Z', 'light'], ['soir', '2028-05-08T03:35:00Z', 'dark'], ['nuit', '2028-05-08T07:30:00Z', 'dark']]) {
      const a = await ouvrir(b, alice, { heure, theme });
      await a.getByText('Aujourd’hui').waitFor();
      await a.getByText('Dimanche 7 mai, Moʻorea').waitFor();
      await capture(a, `lot2-pendant-${nom}`);
      pages.push(a);
    }
    const fin = await ouvrir(b, bob, { heure: '2028-06-01T10:00:00Z' });
    await fin.getByText('Quel voyage !').waitFor();
    return [...pages, fin];
  },
};

const filtre = process.argv[2]?.toLowerCase();
await demarrer();
const browser = await chromium.launch();
let echecs = 0;
for (const [nom, jouer] of Object.entries(parcours)) {
  if (filtre && !nom.includes(filtre)) continue;
  await vider();
  const debut = Date.now();
  try {
    const pages = await jouer(browser);
    assert.deepEqual(pages.flatMap((p) => p.erreurs), [], 'erreurs dans la console');
    console.log(`✓ ${nom} (${((Date.now() - debut) / 1000).toFixed(1)} s)`);
  } catch (e) {
    echecs++;
    console.log(`✗ ${nom} : ${e.message}`);
    for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `/tmp/echec-${nom.replaceAll(' ', '-')}-${c.pages().indexOf(p)}.png` }).catch(() => {});
  }
  for (const c of browser.contexts()) await c.close();
}
await browser.close();
await arreter();
process.exit(echecs ? 1 : 0);
