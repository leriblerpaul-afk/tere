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
