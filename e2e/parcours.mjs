/** Parcours complets dans un vrai navigateur. Voir e2e/README.md. */
import assert from 'node:assert/strict';
import { copyFileSync, readFileSync } from 'node:fs';

import { strToU8, zipSync } from 'fflate';

import { APP, capture, choisirDate, chromium, FORMATS, ouvrir } from './outils.mjs';
import { arreter, demarrer, PERSONNES, session, sql, vider } from './serveur.mjs';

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

/** Choisit un fichier avec le bouton nommé. */
async function fichier(x, bouton, f) {
  const [c] = await Promise.all([x.waitForEvent('filechooser'), x.getByRole('button', { name: bouton }).last().click()]);
  await c.setFiles(f);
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

/** Une fausse photo de lagon, dessinée sur place : aucune image réelle dans les tests. */
async function imageFictive(b) {
  const page = await b.newPage({ viewport: { width: 1600, height: 1100 } });
  await page.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(#8fd3e8 0 42%,#0b7f96 42% 47%,#2bb3b8 47% 66%,#8fe0d0 66% 78%,#f4e3bd 78%)"><svg viewBox="0 0 1600 1100"><path d="M-20 470 260 250 420 330 610 170 860 400 1050 470Z" fill="#2c6b45"/><ellipse cx="1240" cy="520" rx="240" ry="34" fill="#f4e3bd"/><path d="M1040 510q200-120 400 0Z" fill="#3a8a4d"/><path d="M620 760q120 60 300 0l-40 44h-220Z" fill="#c92a36"/></svg>`);
  const buffer = await page.screenshot({ type: 'jpeg', quality: 92 });
  await page.close();
  return buffer;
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

  /** Premier retour de Google dans une app vide, y compris quand le téléphone répond mal. */
  async 'connexion google'(b) {
    await semer();
    const cas = {
      normal: async () => {},
      lent: (ctx) => ctx.route('**/rest/v1/**', async (r) => (await new Promise((k) => setTimeout(k, 1200)), r.continue().catch(() => {}))),
      // App web à peine revenue de Google sur iPhone : les animations ne tournent pas.
      'animations figées': (ctx) => ctx.addInitScript(() => void (window.requestAnimationFrame = () => 0)),
      // Bug connu de Safari : la base du navigateur ne répond jamais.
      'stockage muet': (ctx) => ctx.addInitScript(() => void (IDBFactory.prototype.open = () => ({}))),
      'police muette': (ctx) => ctx.route('**/*.ttf', () => {}),
      'serveur muet': (ctx) => ctx.route('**/rest/v1/**', () => {}),
    };
    return Promise.all(
      Object.entries(cas).map(async ([nom, prepare]) => {
        const ctx = await b.newContext({ viewport: FORMATS.iphone, colorScheme: 'dark', isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
        ctx.setDefaultTimeout(25000);
        await prepare(ctx);
        await ctx.route('**/auth/v1/authorize**', (r) => {
          const retour = new URL(new URL(r.request().url()).searchParams.get('redirect_to'));
          retour.searchParams.set('code', 'exemple');
          return r.fulfill({ status: 302, headers: { location: retour.href } });
        });
        await ctx.route('**/auth/v1/token?grant_type=pkce**', (r) => r.fulfill({ json: session(alice.id, 'Alice'), headers: { 'access-control-allow-origin': '*' } }));
        const p = await ctx.newPage();
        p.erreurs = [];
        p.on('pageerror', (e) => p.erreurs.push(`${nom} : ${e.message}`));
        await p.goto(APP);
        await p.getByRole('button', { name: 'Continuer avec Google' }).click();
        if (nom === 'serveur muet') await p.getByRole('button', { name: 'Réessayer' }).waitFor();
        else {
          await p.getByRole('tab', { name: 'Itinéraire' }).waitFor();
          // Rien ne doit rester posé par-dessus l'écran.
          await jusqua(async () => p.getByRole('tab', { name: 'Budget' }).click({ timeout: 1500 }).then(() => true, () => false), `écran libre (${nom})`, 10000);
          await p.getByText('Ajouter une dépense').waitFor();
        }
        return p;
      }),
    );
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
    await a2.goto(`${APP}/reglages`);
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

  /** Avant le départ : l'île de la semaine et le paysage qui se rapproche ; puis le billet, la veille, sans réseau. */
  async 'accueil et billet'(b) {
    const { u } = await semer();
    await sql(`update tere_items set status = 'reserve', booking_ref = 'EXEMPLE', details = details || '{"compagnie":"Compagnie d’exemple","numero":"EX 123","bagages":"23 kg"}' where id = $1`, [u(24)]);
    const loin = await ouvrir(b, alice, { heure: '2027-09-06T09:00:00Z' });
    await loin.getByRole('button', { name: /^L’île de la semaine/ }).waitFor();
    await loin.getByRole('button', { name: /^C’est réservé/ }).waitFor();
    await capture(loin, 'lot14-envie-loin');
    const ile1 = await loin.getByRole('button', { name: /^L’île de la semaine/ }).getAttribute('aria-label');
    await loin.clock.setFixedTime(new Date('2027-09-13T09:00:00Z'));
    await loin.reload();
    await loin.getByRole('button', { name: /^L’île de la semaine/ }).waitFor();
    assert.notEqual(await loin.getByRole('button', { name: /^L’île de la semaine/ }).getAttribute('aria-label'), ile1, 'une autre île la semaine suivante');
    const pres = await ouvrir(b, bob, { format: 'petit', theme: 'dark', heure: '2028-04-25T17:00:00Z' });
    await pres.getByText('Dans 8 jours').waitFor();
    await capture(pres, 'lot14-envie-pres-nuit');
    await pres.getByRole('button', { name: /^L’île de la semaine/ }).click();
    await pres.waitForURL(/explorer/);

    // La veille du vol : Alice range le billet, Bob le garde sans rien faire et l'ouvre sans réseau.
    const heure = '2028-05-09T22:00:00Z';
    const a = await ouvrir(b, alice, { heure });
    await a.getByText('Demain, dans 22 h 15').waitFor();
    await a.getByRole('button', { name: 'Ajouter le billet' }).click();
    await fichier(a, 'Ajouter un document', { name: 'Billet d’exemple.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') });
    await a.getByRole('button', { name: 'Enregistrer le document' }).click();
    await jusqua(async () => (await sql(`select 1 from tere_files where kind = 'document'`)).length === 1, 'billet envoyé');
    await a.goto(APP);
    await a.getByText('Lisible même sans réseau').waitFor();
    await a.getByRole('button', { name: 'Copier' }).click();
    await a.getByRole('button', { name: 'Copiée' }).waitFor();
    await capture(a, 'lot14-billet');
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark', heure });
    await p.getByText('Lisible même sans réseau').waitFor();
    await jusqua(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'réserve hors ligne prête', 20000);
    await p.context().setOffline(true);
    await p.reload();
    await p.getByText('Lisible même sans réseau').waitFor();
    await capture(p, 'lot14-billet-nuit');
    // Sur téléphone, le billet part vers la feuille de partage ; ici, le navigateur l'enregistre.
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Ouvrir Billet d’exemple' }).click()]);
    assert.match(readFileSync(await d.path(), 'latin1'), /^%PDF/);
    return [loin, pres, a, p];
  },

  /** Rêves cochés avec leur photo, voyage en chiffres, puis le livre en PDF. */
  async 'rêves, chiffres et livre'(b) {
    const { u, c } = await semer();
    const image = await imageFictive(b);
    const heure = '2028-05-08T20:30:00Z';
    const a = await ouvrir(b, alice, { heure });
    await a.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await a.goto(`${APP}/reves`);
    assert.equal(await a.getByText('Voir une baleine').count(), 0, 'pas de baleine en mai');
    await a.getByRole('button', { name: 'Ajouter : Nager avec une raie' }).click();
    await a.getByRole('textbox', { name: 'Un rêve à vous' }).fill('Danser pieds nus sur la plage');
    await a.getByRole('button', { name: 'Ajouter ce rêve' }).click();
    await a.getByRole('checkbox', { name: 'Danser pieds nus sur la plage' }).waitFor();
    // Bob le voit, le coche, ajoute la photo.
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark', heure });
    await p.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await p.goto(`${APP}/idees`);
    assert.equal(await p.getByText('Nager avec une raie').count(), 0, 'les rêves ne se mélangent pas aux idées');
    await p.goto(`${APP}/reves`);
    await p.getByRole('checkbox', { name: 'Nager avec une raie' }).click();
    await p.getByText('Réalisé le lundi 8 mai').waitFor();
    await fichier(p, 'Ajouter des photos', { name: 'raie.jpg', mimeType: 'image/jpeg', buffer: image });
    await p.getByRole('button', { name: 'Photo 1 sur 1, agrandir' }).waitFor();
    await jusqua(async () => (await sql(`select 1 from tere_files where kind = 'photo'`)).length === 1, 'photo du rêve envoyée');
    await capture(p, 'lot14-reves-nuit');
    await a.getByText('1 rêve réalisé sur 2').waitFor();
    await capture(a, 'lot14-reves');

    // Deux journées racontées.
    await a.goto(`${APP}/jour/2028-05-07`);
    await a.getByLabel('Mes mots').fill('L’eau était si claire qu’on voyait nos ombres au fond. On a suivi une raie jusqu’au bord du récif, sans un bruit, puis on est rentrés affamés.');
    for (let k = 1; k <= 3; k++) {
      await fichier(a, 'Ajouter des photos', { name: `lagon-${k}.jpg`, mimeType: 'image/jpeg', buffer: image });
      await a.getByRole('button', { name: `Photo ${k} sur ${k}, agrandir` }).waitFor();
    }
    await sql(`insert into tere_journal (id, couple_id, trip_id, day, user_id, text) values ($1,$2,$3,'2028-05-07',$4,'Première raie de ma vie !'), ($5,$2,$3,'2028-05-05',$4,'Le marché au petit matin, les fleurs partout.')`, [u(90), c, u(1), bob.id, u(91)]);
    await sql(`insert into tere_expenses (id, couple_id, trip_id, title, category, spent_on, amount_minor, currency, rate_micro, eur_cents, paid_by, split_mode, shares) values ($1,$2,$3,'Dîner d’exemple','repas','2028-05-07',9000,'XPF',8380,7542,$4,'moitie',$5)`, [u(92), c, u(1), alice.id, JSON.stringify([{ user: alice.id, cents: 3771 }, { user: bob.id, cents: 3771 }])]);
    await jusqua(async () => (await sql(`select 1 from tere_files where kind = 'photo'`)).length === 4, 'photos envoyées');

    // Au retour : l'accueil propose le livre et les chiffres.
    const r = await ouvrir(b, bob, { heure: '2028-06-01T10:00:00Z' });
    await r.getByRole('button', { name: 'Voir le livre du voyage' }).waitFor();
    await capture(r, 'lot14-retour');
    await r.getByRole('button', { name: 'Le voyage en chiffres' }).click();
    await r.getByText('Dîner d’exemple').waitFor();
    await capture(r, 'lot14-chiffres');
    await Promise.all([r.waitForEvent('download'), r.getByRole('button', { name: 'Partager en image' }).click()]);
    await r.goto(`${APP}/livre`);
    await r.getByRole('button', { name: 'Garder le PDF' }).waitFor({ timeout: 40000 });
    assert.equal(await r.getByText(/photos? manque/).count(), 0);
    await capture(r, 'lot14-livre');
    const [d] = await Promise.all([r.waitForEvent('download'), r.getByRole('button', { name: 'Garder le PDF' }).click()]);
    const chemin = await d.path();
    assert.match(readFileSync(chemin, 'latin1').slice(0, 8), /^%PDF-1\.4/);
    if (process.env.LIVRE) copyFileSync(chemin, process.env.LIVRE);
    const v = await ouvrir(b, alice, { heure: '2028-02-01T10:00:00Z', format: 'petit', theme: 'dark' });
    await v.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await v.goto(`${APP}/chiffres`);
    await v.getByText('Le compteur démarre au départ').waitFor();
    return [a, p, r, v];
  },

  /** Un vocal enregistré par Alice, écouté par Bob sans réseau. */
  async 'vocal du soir'(b) {
    await semer();
    const heure = '2028-05-08T07:30:00Z';
    const a = await ouvrir(b, alice, { heure });
    await a.context().grantPermissions(['microphone'], { origin: APP });
    await a.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await a.goto(`${APP}/jour/2028-05-07`);
    await a.getByRole('button', { name: 'Enregistrer un vocal' }).click();
    await a.getByText('0:02').waitFor();
    await a.getByRole('button', { name: 'Terminer' }).scrollIntoViewIfNeeded();
    await capture(a, 'lot15-vocal');
    await a.getByRole('button', { name: 'Terminer' }).click();
    await a.getByRole('button', { name: /^Écouter Vocal, \d+ s/ }).waitFor();
    await jusqua(async () => (await sql(`select 1 from tere_files where kind = 'document' and mime like 'audio/%' and owner_id = '2028-05-07'`)).length === 1, 'vocal envoyé');
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark', heure });
    await p.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await p.goto(`${APP}/souvenirs`);
    await p.getByText('1 vocal à réécouter').click();
    const lire = p.getByRole('button', { name: /^Écouter Vocal/ });
    await lire.waitFor();
    await p.waitForTimeout(800);
    await p.context().setOffline(true);
    await lire.click();
    await p.getByText('Lecture en cours').waitFor();
    await capture(p, 'lot15-vocal-nuit');
    await p.getByText('Toucher pour écouter').waitFor();
    await p.context().setOffline(false);
    await p.getByRole('button', { name: /^Supprimer Vocal/ }).click();
    await p.getByRole('button', { name: 'Supprimer', exact: true }).click();
    await a.getByRole('button', { name: 'Enregistrer un vocal' }).waitFor();
    // Sans micro, l'app explique quoi faire.
    const refus = await ouvrir(b, bob, { heure });
    await refus.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('non'), { name: 'NotAllowedError' })); });
    await refus.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    await refus.goto(`${APP}/jour/2028-05-07`);
    await refus.getByRole('button', { name: 'Enregistrer un vocal' }).click();
    await refus.getByText(/Le micro est bloqué/).waitFor();
    return [a, p, refus];
  },

  async 'importer un voyage'(b) {
    const a = await ouvrir(b, alice);
    await creerVoyage(a);
    const exemple = readFileSync('src/domain/exemple-import.json', 'utf8');
    const reponse = 'Voici votre voyage :\n```json\n' + exemple.replace('"notes": "Exemple fictif"', '"notes": "Exemple fictif", "humeur": "ravie"') + '\n```\nBon voyage !';
    await a.getByRole('button', { name: 'Importer depuis Claude' }).click();
    await a.evaluate((t) => navigator.clipboard.writeText(t), reponse);
    await a.getByRole('button', { name: 'Coller', exact: true }).click();
    await a.getByText('7 nouveautés').waitFor();
    await a.getByText(/humeur/).waitFor(); // champ inconnu : un avertissement, pas un blocage
    await capture(a, 'lot3-apercu');
    await a.getByRole('button', { name: 'Enregistrer 7 lignes' }).click();
    await a.getByText('7 lignes enregistrées').waitFor();
    await a.getByRole('button', { name: 'Voir l’itinéraire' }).click();
    await a.getByRole('button', { name: /^Moʻorea, 4 au 8 mai/ }).waitFor();
    await capture(a, 'lot3-itineraire-importe');

    // Bob importe la même chose de son côté : aucun doublon.
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    await p.getByRole('button', { name: /^Moʻorea, 4 au 8 mai/ }).waitFor();
    await p.goto(`${APP}/importer`);
    await p.getByLabel('Ou colle le texte ici').fill(exemple);
    await p.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await p.getByText('7 sans changement', { exact: true }).waitFor();
    // Une ligne changée à la main est décochée à l'import suivant.
    await sql(`update tere_items set title = 'Notre pension' where ref = 'moorea-pension'`);
    await p.goto(`${APP}/importer`);
    await jusqua(async () => {
      await p.goto(`${APP}/importer`);
      await p.getByLabel('Ou colle le texte ici').fill(exemple);
      await p.getByRole('button', { name: 'Voir l’aperçu' }).click();
      return p.getByText('Modifié à la main depuis le dernier import').isVisible();
    }, 'modification à la main reconnue');
    await capture(p, 'lot3-reimport-nuit');
    assert.equal(await p.getByRole('button', { name: 'Rien à enregistrer' }).isDisabled(), true);
    assert.equal((await sql('select count(*)::int n from tere_items'))[0].n, 4);

    // Un élément supprimé ne revient pas tout seul.
    await sql(`update tere_items set deleted_at = now() where ref = 'table-exemple'`);
    await jusqua(async () => {
      await p.goto(`${APP}/importer`);
      await p.getByLabel('Ou colle le texte ici').fill(exemple);
      await p.getByRole('button', { name: 'Voir l’aperçu' }).click();
      return p.getByText(/supprimé dans l’app/).isVisible();
    }, 'suppression reconnue');
    assert.equal(await p.getByRole('button', { name: 'Rien à enregistrer' }).isDisabled(), true);
    await sql(`update tere_items set deleted_at = null where ref = 'table-exemple'`);

    // Copier pour Claude : même format, sans référence de réservation.
    await sql(`update tere_items set booking_ref = 'SECRET1' where ref = 'moorea-pension'`);
    await a.goto(`${APP}/menu`);
    await a.getByRole('button', { name: /^Copier pour Claude/ }).click();
    await a.getByText('Copié, colle-le dans Claude').waitFor();
    const copie = await a.evaluate(() => navigator.clipboard.readText());
    assert.equal(JSON.parse(copie).elements.length, 4);
    assert.ok(!copie.includes('SECRET1'));
    await capture(a, 'lot3-menu');
    return [a, p];
  },

  async 'idées à la main'(b) {
    await semer();
    const a = await ouvrir(b, alice);
    await a.getByRole('tab', { name: 'Idées' }).click();
    await a.getByText('Qu’est-ce qui vous fait envie ?').waitFor();
    await capture(a, 'lot3-idees-vide');
    const photo = await imageFictive(b);
    const nouvelle = async (titre, ile, extra = {}) => {
      await a.getByRole('button', { name: 'Ajouter une idée' }).click();
      await a.getByLabel('Titre').fill(titre);
      if (extra.type) await a.getByRole('radio', { name: extra.type }).click();
      await a.getByRole('radio', { name: ile, exact: true }).click();
      if (extra.description) await a.getByLabel('Description').fill(extra.description);
      if (extra.lien) await a.getByLabel('Lien').fill(extra.lien);
      if (extra.prix) await a.getByLabel('Prix').fill(extra.prix);
      if (extra.photo) {
        const [chooser] = await Promise.all([a.waitForEvent('filechooser'), a.getByRole('button', { name: 'Ajouter des photos' }).click()]);
        await chooser.setFiles({ name: 'lagon.jpg', mimeType: 'image/jpeg', buffer: photo });
        await a.getByRole('button', { name: 'Retirer cette photo' }).waitFor();
        await capture(a, 'lot3-nouvelle-idee');
      }
      await a.getByRole('button', { name: 'Ajouter aux idées' }).click();
      await a.getByRole('button', { name: 'Mettre dans l’itinéraire' }).waitFor();
    };
    await nouvelle('Marché aux fleurs', 'Tahiti', { description: 'Y aller tôt, avant la chaleur.' });
    await a.getByRole('button', { name: 'Retour' }).click();
    await nouvelle('Pique-nique sur un motu', 'Moʻorea', { description: 'En kayak depuis la plage, avec des fruits du bord de route.', lien: 'exemple.test/motu', prix: '4000', photo: true });
    await capture(a, 'lot3-idee');
    await a.getByRole('button', { name: 'Retour' }).click();

    // L'idée, sa photo et le lien arrivent chez Bob ; deux cœurs la font remonter.
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    await p.getByRole('tab', { name: 'Idées' }).click();
    await p.getByRole('switch', { name: 'Coup de cœur pour Marché aux fleurs' }).click();
    await a.getByRole('switch', { name: 'Coup de cœur pour Marché aux fleurs, Bob aime déjà' }).click();
    await jusqua(async () => (await p.locator('[role=switch]').first().getAttribute('aria-label')).includes('Marché aux fleurs, Alice aime déjà'), 'double cœur en tête chez Bob');
    await jusqua(() => p.evaluate(() => [...document.images].some((i) => i.src.startsWith('blob:') && i.naturalWidth > 0)), 'photo reçue chez Bob');
    await capture(p, 'lot3-idees-nuit');
    await a.getByRole('button', { name: /^Filtrer/ }).click();
    await a.getByRole('radio', { name: 'Moins de 50 €' }).click();
    assert.equal(await a.getByRole('button', { name: /^Marché aux fleurs/ }).count(), 0);
    await capture(a, 'lot3-idees-filtre');

    // Un geste la place dans une journée, elle garde tout.
    await a.getByRole('button', { name: 'Mettre dans l’itinéraire' }).click();
    await capture(a, 'lot3-placer');
    await a.getByRole('button', { name: 'Placer le lundi 8 mai' }).click();
    await a.getByRole('button', { name: /^Activité : Pique-nique sur un motu, Choisi/ }).waitFor();
    await jusqua(async () => (await sql(`select 1 from tere_items where title like 'Pique%' and starts_at is not null`)).length === 1, 'jour envoyé au serveur');
    const [i] = await sql(`select starts_at, status, url, notes from tere_items where title like 'Pique%'`);
    assert.deepEqual(i, { starts_at: '2028-05-08', status: 'choisi', url: 'https://exemple.test/motu', notes: 'En kayak depuis la plage, avec des fruits du bord de route.' });
    await jusqua(async () => (await p.getByRole('button', { name: /^Pique-nique/ }).count()) === 0, 'elle quitte les idées chez Bob');
    return [a, p];
  },

  async 'partager une dépense'(b) {
    const { u } = await semer();
    await sql(`update tere_trips set budget_cents = 600000, budget_by_category = '{"hebergement":100000,"repas":60000}' where id = $1`, [u(1)]);
    const a = await ouvrir(b, alice);
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    for (const x of [a, p]) await x.getByRole('tab', { name: 'Budget' }).click();
    await a.getByText('Rien à partager pour l’instant').waitFor();

    // Une dépense en francs, partagée moitié-moitié.
    const ajouter = async (page, montant, titre, reste = async () => {}) => {
      await page.getByRole('button', { name: 'Ajouter une dépense' }).click();
      await page.getByLabel('Montant', { exact: true }).fill(montant);
      await page.getByLabel('C’était quoi ?').fill(titre);
      await reste();
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await page.getByRole('button', { name: 'Ajouter une dépense' }).waitFor();
    };
    await ajouter(a, '12 000', 'Dîner à la roulotte', async () => {
      await a.getByText('Soit 100,56 €').waitFor();
      await capture(a, 'lot4-depense');
    });
    await p.getByText('Bob doit 50,28 € à Alice').waitFor();
    // Bob paie à son tour, en parts, avec un reçu.
    const photo = await imageFictive(b);
    await ajouter(p, '30', 'Courses du marché', async () => {
      await p.getByRole('radio', { name: 'EUR' }).click();
      await p.getByRole('radio', { name: 'Courses' }).click();
      await p.getByRole('radio', { name: 'En parts' }).click();
      await p.getByRole('button', { name: 'Parts de Alice : plus' }).click();
      const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: 'Photo du reçu' }).click()]);
      await chooser.setFiles({ name: 'recu.jpg', mimeType: 'image/jpeg', buffer: photo });
      await p.getByLabel('Reçu').waitFor();
      await capture(p, 'lot4-parts-nuit');
    });
    await a.getByText('Bob doit 30,28 € à Alice').waitFor();

    // Un prix de l'itinéraire : dire qui paie suffit, l'équilibre suit sur les deux téléphones.
    await a.getByRole('radio', { name: 'Chacun sa part' }).click();
    await a.getByText('Ferry d’exemple').first().waitFor();
    await capture(a, 'lot10-qui-paie');
    await a.getByRole('tab', { name: 'Itinéraire' }).click();
    await a.getByRole('button', { name: /^Moʻorea, / }).click();
    await a.getByRole('button', { name: /^Hébergement : Pension/ }).first().click();
    await a.getByRole('radio', { name: 'Payé' }).click();
    await a.getByText('Qui a payé ?').waitFor();
    await a.getByRole('button', { name: 'Alice', exact: true }).click();
    await a.getByRole('radio', { name: 'Pour nous deux' }).waitFor();
    await capture(a, 'lot10-element');
    await p.getByText('Bob doit 273,30 € à Alice').waitFor();
    // À la création aussi : Bob va payer 10 000 francs pour deux, rien d'autre à saisir.
    await a.getByRole('button', { name: 'Retour' }).last().click();
    await a.getByRole('button', { name: 'Ajouter le 7 mai' }).first().click();
    await a.getByLabel('Titre').fill('Sortie d’exemple');
    await a.getByLabel('Prix').fill('10000');
    await a.getByRole('radio', { name: 'Bob' }).click();
    await capture(a, 'lot10-formulaire');
    await a.getByRole('button', { name: 'Ajouter', exact: true }).last().click();
    await p.getByText('Bob doit 231,40 € à Alice').waitFor();
    await p.getByText('En comptant 83,80 € encore à payer.').waitFor();
    await sql(`update tere_items set deleted_at = now() where title = 'Sortie d’exemple'`);
    await a.reload();
    await a.getByRole('button', { name: 'Retour' }).last().click();
    await a.getByRole('tab', { name: 'Budget' }).click();
    await a.getByText('Bob doit 273,30 € à Alice').waitFor();
    await p.reload();
    await p.getByRole('tab', { name: 'Budget' }).click();
    await p.getByText('Bob doit 273,30 € à Alice').waitFor();
    await capture(a, 'lot4-budget');
    await capture(p, 'lot4-budget-nuit');

    // Le tableau exporté contient les trois dépenses et leurs parts.
    await a.getByRole('button', { name: /^Voir les/ }).click();
    await capture(a, 'lot4-depenses');
    const [fichier] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: /^Exporter en tableau/ }).click()]);
    const csv = readFileSync(await fichier.path(), 'utf8');
    assert.equal(csv.trim().split('\r\n').length, 4);
    assert.match(csv, /12000;XPF;100,56;Alice;50,28;50,28/);
    await a.getByRole('button', { name: 'Retour' }).last().click();

    // Convertisseur en un geste, puis remboursement : retour à l'équilibre des deux côtés.
    await a.getByRole('button', { name: 'Convertir des francs pacifiques' }).click();
    await a.getByLabel('Montant', { exact: true }).fill('4500');
    await a.getByText('37,71 €').waitFor();
    await capture(a, 'lot4-convertir');
    await a.getByRole('button', { name: /^(Fermer|Retour)$/ }).last().click();
    await p.getByRole('button', { name: 'C’est remboursé' }).click();
    await capture(p, 'lot4-remboursement-nuit');
    await p.getByRole('button', { name: 'Enregistrer' }).click();
    for (const x of [a, p]) await x.getByText('Vous êtes à l’équilibre').waitFor();

    await a.getByRole('button', { name: 'Modifier le budget visé' }).click();
    await capture(a, 'lot4-budget-vise');
    await a.getByRole('button', { name: 'Enregistrer' }).click();
    const [t] = await sql('select budget_cents::int, budget_by_category from tere_trips');
    assert.deepEqual(t, { budget_cents: 600000, budget_by_category: { hebergement: 100000, repas: 60000 } });
    return [a, p];
  },

  async 'cocher une tâche'(b) {
    const { u } = await semer();
    const a = await ouvrir(b, alice);
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    for (const x of [a, p]) await x.getByRole('tab', { name: 'Préparatifs' }).click();
    await a.getByText('Bientôt').waitFor();
    // Rien n'est écrit en base tant que personne n'a rien touché.
    assert.equal((await sql('select 1 from tere_tasks')).length, 0);

    // Alice coche, Bob voit qui l'a fait.
    await a.getByRole('checkbox', { name: 'Vérifier les deux passeports' }).first().click();
    await p.getByRole('button', { name: /^Administratif, 1 sur/ }).click();
    await p.getByText('Fait par Alice').waitFor();
    await capture(a, 'lot5-a-faire');
    await capture(p, 'lot5-themes-nuit');
    await a.getByText('Tout ce qu’il y a à faire').scrollIntoViewIfNeeded();
    await a.mouse.wheel(0, 500);
    await capture(a, 'lot10-familles');
    await jusqua(async () => (await sql(`select 1 from events where title = '🌺 Demander un ESTA chacun' and deleted_at is null and reminders = '1440,7200' and all_day`)).length === 1, 'échéance dans Tandem');
    await jusqua(async () => (await sql(`select 1 from events where title like '%passeports%' and deleted_at is null`)).length === 0, 'tâche faite, retirée de Tandem');

    // Une fiche sourcée, confiée à Bob, avec une autre échéance.
    await a.getByRole('button', { name: /^Administratif, 1 sur/ }).click();
    await a.getByRole('button', { name: /^Ouvrir Demander un ESTA chacun/ }).last().click();
    await a.getByText(/^Vérifié le/).waitFor();
    await capture(a, 'lot5-esta');
    await a.getByRole('radio', { name: 'Bob' }).click();
    await choisirDate(a, 'À faire avant le', '2028-02-01');
    await a.getByRole('button', { name: 'Enregistrer' }).click();
    await p.getByText('Avant le 1er févr. 2028, pour toi').first().waitFor();

    await jusqua(async () => (await sql(`select 1 from events where title = '🌺 Demander un ESTA chacun' and start_at = '2028-01-31T23:00Z' and notes like 'Pour Bob%'`)).length === 1, 'date suivie dans Tandem');

    // Une tâche à nous : catégorie créée sur place, emoji de la tâche tapé au clavier, visible chez Bob.
    await a.getByRole('button', { name: 'Ajouter une tâche' }).click();
    await a.getByRole('textbox', { name: 'Tâche' }).fill('Réserver le dîner d’exemple');
    await a.getByRole('radio', { name: 'Restaurants' }).click();
    await capture(a, 'lot11-categories');
    await a.getByRole('radio', { name: 'À préparer' }).click();
    await a.getByRole('button', { name: 'Créer une catégorie' }).click();
    await a.getByLabel('Nom de la catégorie').fill('Lune de miel');
    await a.getByRole('radio', { name: '💍' }).click();
    await capture(a, 'lot11-creer');
    await a.getByRole('button', { name: 'Créer la catégorie' }).click();
    assert.equal(await a.getByRole('radio', { name: 'Lune de miel' }).getAttribute('aria-checked'), 'true');
    await a.getByRole('button', { name: 'Changer l’emoji' }).click();
    await a.getByLabel('Un autre emoji').fill('🦄');
    await capture(a, 'lot11-emoji');
    await a.getByRole('button', { name: 'Enregistrer' }).click();
    await jusqua(async () => (await sql(`select 1 from tere_tasks where theme = 'perso/preparer/💍/Lune de miel|🦄'`)).length === 1, 'tâche avec sa catégorie');
    await p.getByRole('button', { name: /^À préparer, 0 sur/ }).click();
    await p.getByRole('heading', { name: /Lune de miel/ }).scrollIntoViewIfNeeded();
    await p.getByRole('checkbox', { name: 'Réserver le dîner d’exemple' }).waitFor();
    await capture(p, 'lot11-chez-bob-nuit');

    // Changer le départ décale les échéances.
    await sql(`update tere_trips set leave_on = '2028-05-04' where id = $1`, [u(1)]);
    await sql(`update tere_items set details = details || '{"compagnie":"Air Tahiti"}' where id = $1`, [u(24)]);
    for (const x of [a, p]) await x.reload();
    await p.getByRole('button', { name: /^Administratif, 1 sur/ }).click();
    await p.getByText('Avant le 2 févr. 2028, pour toi').first().waitFor();

    // Valises : la limite vient du transport le plus strict, un ajout se partage, une suppression tient.
    await a.getByRole('radio', { name: 'Valises' }).click();
    await a.getByText('23 kg en soute, 5 kg en cabine', { exact: true }).waitFor();
    await capture(a, 'lot5-valises');
    await a.getByRole('button', { name: 'Ajouter pour vous deux' }).click();
    await a.getByLabel('Tâche').fill('Jeu de cartes');
    await a.getByRole('button', { name: 'Enregistrer' }).click();
    await p.getByRole('radio', { name: 'Valises' }).click();
    await p.getByRole('checkbox', { name: 'Jeu de cartes' }).waitFor();
    await p.getByRole('button', { name: /^Ouvrir Une multiprise/ }).click();
    await p.getByRole('button', { name: 'Supprimer' }).click();
    await p.getByRole('button', { name: 'Supprimer' }).last().click();
    await jusqua(async () => (await a.getByRole('checkbox', { name: 'Une multiprise' }).count()) === 0, 'multiprise supprimée chez Alice');

    // Hors ligne : cocher, fermer, rouvrir, reconnecter.
    await jusqua(() => a.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'réserve hors ligne prête', 20000);
    await a.reload();
    await a.getByRole('radio', { name: 'Juste avant' }).click();
    await a.context().setOffline(true);
    await a.getByRole('checkbox', { name: 'Peser les valises' }).click();
    await a.waitForTimeout(400);
    await a.reload();
    await a.getByRole('radio', { name: 'Juste avant' }).click();
    assert.equal(await a.getByRole('checkbox', { name: 'Peser les valises' }).getAttribute('aria-checked'), 'true');
    await a.context().setOffline(false);
    await jusqua(async () => (await sql(`select 1 from tere_tasks where title = 'Peser les valises' and done_at is not null`)).length === 1, 'tâche cochée hors ligne envoyée');

    // L'agenda, puis les infos pratiques.
    await a.getByRole('radio', { name: 'À faire' }).click();
    await a.getByText(/dans le calendrier de Tandem/).waitFor();
    const [f] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: 'Ajouter à mon agenda' }).click()]);
    assert.match(readFileSync(await f.path(), 'utf8'), /^BEGIN:VCALENDAR[\s\S]+SUMMARY:[\s\S]+END:VCALENDAR/);
    await a.getByRole('tab', { name: 'Itinéraire' }).click();
    await capture(a, 'lot5-bandeau');
    await a.getByLabel(/^Documents, infos/).first().click();
    await a.getByText('Infos pratiques').click();
    await capture(a, 'lot5-urgences');
    await a.getByRole('button', { name: 'Marae' }).click();
    await capture(a, 'lot5-infos');
    return [a, p];
  },

  async 'les astuces'(b) {
    await semer();
    const a = await ouvrir(b, alice);
    await a.getByRole('tab', { name: 'Astuces' }).click();
    await a.getByText('Avant d’atterrir').waitFor();
    await capture(a, 'lot16-astuces');
    // Les îles hors du voyage restent à portée.
    assert.equal(await a.getByRole('button', { name: /^Aux Marquises, c’est en plein jour/ }).count(), 0);
    await a.getByRole('button', { name: /^Voir aussi les autres îles/ }).click();
    await a.getByRole('button', { name: /^Aux Marquises, c’est en plein jour/ }).waitFor();
    await a.getByRole('button', { name: 'Seulement nos îles' }).click();
    // Un thème, sans réseau, avec ses sources.
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    await p.getByRole('tab', { name: 'Astuces' }).click();
    await p.context().setOffline(true);
    await p.getByRole('radio', { name: 'Nonos et autres bêtes' }).click();
    assert.equal(await p.getByText('Avant d’atterrir').count(), 0);
    await p.getByRole('button', { name: /^Le nono n’est pas un moustique/ }).click();
    await p.getByRole('link', { name: /^InfoTahiti, moustiques et nonos/ }).waitFor();
    await capture(p, 'lot16-nonos-nuit');
    await p.context().setOffline(false);
    return [a, p];
  },

  async 'la carte'(b) {
    await semer();
    const a = await ouvrir(b, alice);
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    for (const x of [a, p]) await x.getByRole('radio', { name: 'Carte' }).click();
    await a.getByRole('button', { name: 'Fakarava, 4 nuits' }).waitFor();
    await capture(a, 'lot6-carte');
    await a.getByRole('radio', { name: 'Société', exact: true }).click();
    await a.getByRole('button', { name: 'Huahine, pas dans le voyage' }).waitFor();
    await a.waitForTimeout(700);
    await capture(a, 'lot6-societe');
    await p.getByRole('radio', { name: 'Toute la Polynésie' }).click();
    await p.waitForTimeout(700);
    await capture(p, 'lot6-tout-nuit');

    // Glisser déplace la carte sans rien ouvrir.
    const avant = await a.getByRole('button', { name: /^Huahine/ }).boundingBox();
    await a.mouse.move(150, 640);
    await a.mouse.down();
    await a.mouse.move(210, 680, { steps: 6 });
    await a.mouse.up();
    await a.waitForTimeout(300);
    const apres = await a.getByRole('button', { name: /^Huahine/ }).boundingBox();
    assert.ok(Math.abs(apres.x - avant.x - 60) < 12 && Math.abs(apres.y - avant.y - 40) < 12, `glissé de ${apres.x - avant.x}, ${apres.y - avant.y}`);

    // Une île hors du voyage : la voir de près, puis l'ajouter.
    await a.getByRole('button', { name: /^Huahine/ }).click();
    await a.getByRole('button', { name: 'Ajouter au voyage' }).waitFor();
    await capture(a, 'lot6-ile');
    await a.getByRole('button', { name: 'Voir de près' }).click();
    await a.waitForTimeout(700);
    await capture(a, 'lot6-huahine');
    await p.getByRole('radio', { name: 'Mon voyage' }).click();
    await p.waitForTimeout(700);
    // Amener Moʻorea au centre, puis zoomer jusqu'au récif.
    const m = await p.getByRole('button', { name: /^Moʻorea/ }).boundingBox();
    await p.mouse.move(180, 600);
    await p.mouse.down();
    await p.mouse.move(360 - m.x - m.width / 2, 600 + 430 - m.y - 22, { steps: 8 });
    await p.mouse.up();
    for (let k = 0; k < 4; k++) {
      await p.getByRole('button', { name: 'Zoomer', exact: true }).click();
      await p.waitForTimeout(150);
    }
    await capture(p, 'lot6-recif-nuit');
    await a.getByRole('button', { name: /^Huahine/ }).click();
    await a.getByRole('button', { name: 'Ajouter au voyage' }).click();
    await a.getByRole('button', { name: 'Ajouter l’étape' }).click();
    await jusqua(async () => (await sql(`select 1 from tere_stages where island = 'huahine'`)).length === 1, 'Huahine ajoutée');
    // Une étape du voyage s'ouvre directement.
    await a.getByRole('radio', { name: 'Mon voyage' }).click();
    await a.waitForTimeout(700);
    await a.getByRole('button', { name: /^Moʻorea, 4 nuits/ }).click();
    await a.getByText('Baie de Cook').first().waitFor();

    // Avec les animations : la pirogue part une fois, et la carte reste juste après un zoom animé.
    const v = await ouvrir(b, alice, { animations: true });
    await v.getByRole('radio', { name: 'Carte' }).click();
    await v.waitForTimeout(1500);
    await capture(v, 'lot6-pirogue');
    const cible = async () => (await v.getByRole('button', { name: /^Tahiti, / }).boundingBox()).y;
    await v.getByRole('radio', { name: 'Société', exact: true }).click();
    await v.waitForTimeout(1200);
    const pose = await cible();
    await v.waitForTimeout(400);
    assert.equal(await cible(), pose);
    // Un geste interrompu par un autre ne laisse jamais la carte vide.
    await v.getByRole('button', { name: 'Zoomer', exact: true }).click();
    await v.getByRole('button', { name: 'Dézoomer' }).click();
    await v.getByRole('radio', { name: 'Tuamotu' }).click();
    await v.waitForTimeout(1200);
    await v.getByRole('button', { name: /^Fakarava/ }).waitFor();
    await v.getByRole('button', { name: /^Fakarava/ }).click();
    await v.getByText('Rotoava').first().waitFor();
    return [a, p, v];
  },

  async 'documents, météo et souvenirs'(b) {
    const { u } = await semer();
    // Ni Open-Meteo ni Wikimedia pendant les essais : des réponses d'exemple au même format.
    const jours = Array.from({ length: 16 }, (_, k) => `2028-05-${String(7 + k).padStart(2, '0')}`);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAEAQH/7yMK/gAAAABJRU5ErkJggg==', 'base64');
    let photo = png;
    const reponses = async (p) => {
      await p.context().route('https://api.open-meteo.com/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { daily: { time: jours, weather_code: jours.map((_, k) => [80, 1, 2, 61, 95, 3][k % 6]), temperature_2m_max: jours.map(() => 28.4), temperature_2m_min: jours.map(() => 23.1), precipitation_probability_max: jours.map((_, k) => (k * 17) % 90) } } }));
      await p.context().route('https://commons.wikimedia.org/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { query: { pages: Object.fromEntries([1, 2, 3, 4, 5].map((k) => [k, { title: `File:Lagon_d'exemple_${k}.jpg`, index: k, imageinfo: [{ thumburl: `https://upload.wikimedia.org/exemple-${k}.jpg`, descriptionurl: 'https://commons.wikimedia.org/wiki/Exemple', mime: 'image/jpeg', thumbwidth: 640, thumbheight: 420, extmetadata: { Artist: { value: 'Autrice d’exemple' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }])) } } }));
      await p.context().route('https://upload.wikimedia.org/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'image/png', body: photo }));
    };
    const heure = '2028-05-07T20:30:00Z';
    const a = await ouvrir(b, alice, { heure });
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark', heure });
    // Une image d'exemple dessinée sur place : aucune vraie photo dans le dépôt.
    photo = Buffer.from(await a.evaluate(() => {
      const k = Object.assign(document.createElement('canvas'), { width: 640, height: 420 });
      const g = k.getContext('2d');
      for (const [c, y] of [['#9fd8e0', 0], ['#5cc8c2', 190], ['#006d77', 270], ['#f3e7c8', 360]]) { g.fillStyle = c; g.fillRect(0, y, 640, 420); }
      g.fillStyle = '#2f6b3c'; g.beginPath(); g.moveTo(90, 200); g.lineTo(230, 70); g.lineTo(330, 150); g.lineTo(400, 100); g.lineTo(560, 200); g.fill();
      return k.toDataURL('image/png').split(',')[1];
    }), 'base64');
    for (const x of [a, p]) {
      await reponses(x);
      await x.reload();
    }

    // Le bandeau du jour et la météo de l'étape.
    await a.getByText('28°, averses, pluie 0 %').waitFor();
    await capture(a, 'lot7-aujourdhui');
    await p.getByRole('button', { name: /^Moʻorea, 6 au/ }).click();
    await p.getByRole('img', { name: /^dimanche 7 mai/ }).waitFor();
    await capture(p, 'lot7-meteo-nuit');
    await p.getByRole('button', { name: 'Retour' }).click();
    await p.getByRole('button', { name: /^Tahiti, 4 au/ }).waitFor();

    // Un billet en PDF, rattaché au vol, que Bob retrouve.
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
    await a.goto(`${APP}/element/${u(24)}`);
    await fichier(a, 'Ajouter un document', { name: 'Billet d’exemple.pdf', mimeType: 'application/pdf', buffer: pdf });
    assert.equal(await a.getByRole('switch', { name: 'Garder uniquement sur ce téléphone' }).getAttribute('aria-checked'), 'false');
    await a.getByRole('button', { name: 'Enregistrer le document' }).click();
    await a.getByRole('button', { name: 'Ouvrir Billet d’exemple, Lisible hors ligne' }).waitFor();

    // Une photo libre, avec son auteur.
    await a.getByRole('button', { name: 'Trouver une photo' }).click();
    await a.getByRole('button', { name: 'Chercher', exact: true }).click();
    await a.getByRole('button', { name: /exemple 2, par Autrice/ }).click();
    await capture(a, 'lot7-photo-libre');
    await a.getByRole('button', { name: 'Utiliser cette photo' }).click();
    await a.getByText('Autrice d’exemple, CC BY-SA 4.0').first().waitFor();
    await jusqua(async () => (await sql(`select 1 from tere_files where credit->>'licence' = 'CC BY-SA 4.0'`)).length === 1, 'photo et crédit envoyés');

    // Une pièce d'identité ne quitte jamais le téléphone.
    await a.goto(`${APP}/documents`);
    await fichier(a, 'Ajouter un document', { name: 'Passeport d’exemple.pdf', mimeType: 'application/pdf', buffer: pdf });
    assert.equal(await a.getByRole('switch', { name: 'Garder uniquement sur ce téléphone' }).getAttribute('aria-checked'), 'true');
    await a.getByRole('button', { name: 'Enregistrer le document' }).click();
    await a.getByRole('button', { name: 'Ouvrir Passeport d’exemple, Uniquement sur ce téléphone' }).waitFor();
    await a.evaluate(() => [...document.querySelectorAll('*')].forEach((e) => e.scrollTop > 0 && (e.scrollTop = 0)));
    await capture(a, 'lot7-documents');
    await a.waitForTimeout(600);
    assert.equal((await sql(`select 1 from tere_files where name ilike '%passeport%'`)).length, 0, 'le passeport reste local');
    assert.equal((await sql(`select 1 from tere_files where kind = 'document'`)).length, 1);

    // Souvenirs : chacun ses mots, le même jour, en même temps.
    await a.goto(`${APP}/jour/2028-05-07`);
    await p.goto(`${APP}/jour/2028-05-07`);
    await a.getByLabel('Mes mots').fill('L’eau était si claire qu’on voyait nos ombres au fond.');
    await p.getByLabel('Mes mots').fill('Première raie !');
    await p.getByText('Les mots de Alice').or(p.getByText('Les mots d’Alice')).waitFor();
    await a.getByText('Première raie !').waitFor();
    await fichier(a, 'Ajouter des photos', { name: 'lagon.png', mimeType: 'image/png', buffer: photo });
    await p.getByRole('button', { name: 'Photo 1 sur 1, agrandir' }).waitFor();
    await capture(a, 'lot7-souvenirs');

    // Depuis l'accueil : la journée se raconte en tête du fil, et se retrouve sous son étape.
    await a.goto(APP);
    await fichier(a, 'Ajouter des photos', { name: 'plage.png', mimeType: 'image/png', buffer: photo });
    await a.getByRole('button', { name: 'Voir les photos du jour, 2' }).waitFor();
    await capture(a, 'lot12-ma-journee');
    await p.goto(APP);
    const carnet = p.getByRole('button', { name: 'Souvenirs du 7 mai' });
    await carnet.scrollIntoViewIfNeeded();
    await p.getByText('7 mai, 2 photos').waitFor();
    await capture(p, 'lot12-fil-nuit');
    await carnet.click();
    await p.getByRole('button', { name: 'Photo 1 sur 2, agrandir' }).waitFor();

    // Bob télécharge tout, coupe le réseau, et retrouve le billet et la page.
    await p.goto(`${APP}/pret`);
    await jusqua(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'réserve hors ligne prête', 20000);
    await p.getByRole('button', { name: 'Tout télécharger' }).click();
    await p.getByText('Tout est sur ce téléphone').waitFor();
    await capture(p, 'lot7-pret-nuit');
    await p.context().setOffline(true);
    await p.goto(`${APP}/documents`);
    await p.getByRole('button', { name: 'Ouvrir Billet d’exemple, Lisible hors ligne' }).waitFor();
    assert.equal(await p.getByText('Passeport d’exemple').count(), 0);
    await p.goto(`${APP}/jour/2028-05-07`);
    await p.getByLabel('Mes mots').fill('Première raie, et la deuxième !');
    await p.waitForTimeout(800);
    await p.reload();
    await jusqua(async () => (await p.getByLabel('Mes mots').inputValue()) === 'Première raie, et la deuxième !', 'mots gardés hors ligne');
    await p.context().setOffline(false);
    await a.getByText('Première raie, et la deuxième !').waitFor();

    // Les mots du voyage, sourcés.
    await a.goto(`${APP}/mots`);
    await a.getByText('ʻIa ora na', { exact: true }).click();
    await a.getByText('Bulletin officiel, programme de tahitien').first().waitFor();
    await capture(a, 'lot7-mots');

    // Trois mois avant : pas de prévision, seulement ce qui est habituel, dit comme tel.
    const t = await ouvrir(b, alice, { format: 'petit', heure: '2028-02-01T09:00:00Z' });
    await t.getByRole('button', { name: /^Moʻorea, 6 au/ }).click();
    await t.getByText('En mai, d’habitude', { exact: true }).waitFor();
    await capture(t, 'lot7-normales');
    return [a, p, t];
  },

  /** Un lien, une journée montrée, et rien d'autre ne sort. Le serveur vit à la vraie date : ce voyage fictif est déjà passé. */
  async 'les proches'(b) {
    const { u } = await semer();
    await sql(`update tere_trips set leave_on = '2026-05-03', start_on = '2026-05-04', end_on = '2026-05-22', home_on = '2026-05-24'`);
    for (const [k, de, a] of [[10, '2026-05-04', '2026-05-06'], [11, '2026-05-06', '2098-05-10'], [12, '2098-05-10', '2098-05-14']]) await sql('update tere_stages set arrive_on = $2, depart_on = $3 where id = $1', [u(k), de, a]);
    await sql(`update tere_items set starts_at = '2026' || substr(starts_at, 5), ends_at = '2026' || substr(ends_at, 5)`);
    const heure = '2026-05-08T03:00:00Z';
    const image = await imageFictive(b);
    const a = await ouvrir(b, alice, { heure });
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark', heure });
    for (const x of [a, p]) await x.getByRole('tab', { name: 'Itinéraire' }).waitFor();
    for (const [jour, mots] of [['2026-05-05', 'Le marché de Papeete au réveil, et déjà des fleurs partout.'], ['2026-05-07', 'L’eau était si claire qu’on voyait nos ombres au fond.'], ['2026-05-06', 'JOURNEE PRIVEE']]) {
      await a.goto(`${APP}/jour/${jour}`);
      await a.getByLabel('Mes mots').fill(mots);
      await fichier(a, 'Ajouter des photos', { name: 'lagon.jpg', mimeType: 'image/jpeg', buffer: image });
      await a.getByRole('button', { name: 'Photo 1 sur 1, agrandir' }).waitFor();
      if (jour !== '2026-05-07') continue;
      await fichier(a, 'Ajouter des photos', { name: 'plage.jpg', mimeType: 'image/jpeg', buffer: image });
      await a.getByRole('button', { name: 'Photo 1 sur 2, agrandir' }).waitFor();
    }
    // Un vocal ce jour-là, que les proches entendront.
    await a.context().grantPermissions(['microphone'], { origin: APP });
    await a.goto(`${APP}/jour/2026-05-07`);
    await a.getByRole('button', { name: 'Enregistrer un vocal' }).click();
    await a.getByText('0:02').waitFor({ timeout: 6000 });
    await a.getByRole('button', { name: 'Terminer' }).click();
    await a.getByRole('button', { name: /^Écouter Vocal/ }).waitFor();
    await jusqua(async () => (await sql('select 1 from tere_files')).length === 5 && (await sql(`select 1 from tere_journal where text <> ''`)).length === 3, 'photos et mots envoyés', 15000);

    // Le lien, puis deux journées montrées sur trois.
    await a.goto(`${APP}/menu`);
    await a.getByRole('button', { name: /^Nos proches/ }).click();
    await a.getByRole('button', { name: 'Créer le lien' }).click();
    await a.getByRole('button', { name: 'Envoyer le lien' }).waitFor();
    await a.getByRole('switch', { name: 'Mardi 5 mai' }).click();
    await a.getByRole('switch', { name: 'Jeudi 7 mai' }).click();
    await jusqua(async () => (await sql('select 1 from tere_published where deleted_at is null')).length === 2, 'journées publiées');
    await capture(a, 'lot13-reglages');
    const [{ token }] = await sql('select token from tere_follow_links');

    // Claire n'a ni compte ni app. On note tout ce que son téléphone reçoit.
    const visiteur = async (theme, format, agent, avant) => {
      const ctx = await b.newContext({ viewport: FORMATS[format], colorScheme: theme, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', reducedMotion: 'reduce', userAgent: agent });
      ctx.setDefaultTimeout(12000);
      if (avant) await ctx.addInitScript(avant);
      const x = await ctx.newPage();
      await x.clock.setFixedTime(new Date(heure));
      x.erreurs = [];
      x.recu = '';
      x.demandes = [];
      x.on('pageerror', (e) => x.erreurs.push(e.message));
      x.on('request', (r) => x.demandes.push(r.url()));
      x.on('response', async (r) => /rest\/v1/.test(r.url()) && (x.recu += await r.text().catch(() => '')));
      return x;
    };
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const photoVisible = (x) => () => x.evaluate(() => [...document.querySelectorAll('img')].some((i) => i.src.startsWith('blob:') && i.naturalWidth > 100));
    await jusqua(async () => (await sql('select 1 from tere_follow_urls')).length === 4, 'adresses des fichiers montrés, et d’eux seuls');
    const claire = await visiteur('light', 'iphone', IPHONE);
    await claire.goto(`${APP}/suivre/${token}`);
    await claire.getByText('Alice et Bob').waitFor();
    await claire.getByText('En ce moment, Moʻorea').waitFor();
    await claire.getByText('2 journées racontées, 3 photos').waitFor();
    assert.equal(await claire.title(), 'Le voyage');
    // iPhone : sans manifeste, l'icône de l'écran d'accueil garde l'adresse avec le lien.
    assert.equal(await claire.locator('link[rel=manifest]').count(), 0);
    await claire.getByText('Dans Safari, touche Partager').waitFor();
    await capture(claire, 'lot13-proches');
    await claire.getByRole('button', { name: 'J’ai compris' }).click();
    await jusqua(() => claire.evaluate(() => [...document.querySelectorAll('img')].some((i) => i.src.startsWith('blob:') && i.naturalWidth > 100)), 'photo affichée');
    await claire.getByRole('switch', { name: /^J’aime le jeudi 7 mai/ }).click();
    await claire.getByLabel('Ton prénom').fill('Claire');
    await claire.getByRole('button', { name: 'Envoyer mon cœur' }).click();
    await claire.getByRole('switch', { name: 'J’aime le jeudi 7 mai, 1 cœur' }).waitFor();
    await claire.getByRole('button', { name: 'Commenter' }).first().click();
    await claire.getByLabel('Ton commentaire').fill('On dirait une carte postale !');
    await claire.getByRole('button', { name: 'Envoyer', exact: true }).click();
    await claire.getByText('On dirait une carte postale !').waitFor();
    await claire.getByRole('button', { name: 'Commenter' }).first().scrollIntoViewIfNeeded();
    await capture(claire, 'lot13-reactions');

    // Bob lit et répond, Claire le voit.
    await p.goto(`${APP}/jour/2026-05-07`);
    await p.getByText('1 cœur : Claire').waitFor();
    await p.getByLabel('Leur répondre').fill('Et l’eau est à 28 degrés !');
    await p.getByRole('button', { name: 'Envoyer', exact: true }).click();
    await p.getByText('Et l’eau est à 28 degrés !').waitFor();
    await p.getByText('Montrer cette journée').scrollIntoViewIfNeeded();
    await capture(p, 'lot13-journee-nuit');
    await claire.reload();
    await claire.getByText('Et l’eau est à 28 degrés !').waitFor();

    // Le vocal s'écoute.
    await claire.getByRole('button', { name: /^Écouter Vocal/ }).click();
    await claire.getByText('Lecture en cours').waitFor();

    // iPhone : ajoutée à l'écran d'accueil, l'app garde l'adresse et reconnaît Claire, sans rien redemander.
    const adresse = claire.url();
    assert.match(adresse, /\?moi=/);
    const icone = await visiteur('dark', 'iphone', IPHONE, () => Object.defineProperty(navigator, 'standalone', { value: true }));
    await icone.goto(adresse);
    await icone.getByRole('button', { name: 'Supprimer le commentaire de Claire' }).waitFor();
    // La même adresse ouverte par quelqu'un d'autre ne le fait pas passer pour elle.
    const autre = await visiteur('light', 'iphone', IPHONE);
    await autre.goto(adresse);
    await autre.getByText('On dirait une carte postale !').waitFor();
    assert.equal(await autre.getByRole('button', { name: 'Supprimer le commentaire de Claire' }).count(), 0);
    assert.doesNotMatch(autre.url(), /moi=/);

    // Fenêtre sans réserve : les photos arrivent quand même.
    const etroit = await visiteur('light', 'petit', undefined, () => delete window.caches && Object.defineProperty(window, 'caches', { get() { throw new Error('absente'); } }));
    await etroit.goto(`${APP}/suivre/${token}`);
    await jusqua(photoVisible(etroit), 'photo sans réserve');
    // Et si le serveur refuse, la page le dit au lieu d'un carré gris.
    await etroit.route(/object\/sign/, (r) => r.fulfill({ status: 400, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
    await etroit.reload();
    await etroit.getByText('Le serveur refuse (code 400).').first().waitFor();
    await capture(etroit, 'lot17-photo-absente');

    // L'itinéraire prévu : toutes les îles, avec le nom de ce qui est prévu.
    await claire.getByRole('radio', { name: 'Prévu' }).click();
    await claire.getByRole('button', { name: /^Fakarava/ }).waitFor();
    await claire.getByText('Ils dorment ici').first().waitFor();
    await capture(claire, 'lot17-prevu');

    // La carte : toutes les îles prévues.
    await claire.getByRole('radio', { name: 'Carte' }).click();
    await claire.getByRole('button', { name: 'Moʻorea', exact: true }).waitFor();
    await claire.getByRole('button', { name: 'Fakarava', exact: true }).waitFor();
    assert.equal(await claire.getByRole('button', { name: 'Explorer' }).count(), 0);
    await capture(claire, 'lot13-carte');
    await claire.getByRole('button', { name: 'Tahiti', exact: true }).click();
    await claire.getByText('Le marché de Papeete au réveil, et déjà des fleurs partout.').waitFor();

    // Rien de privé n'est arrivé jusqu'à elle, même sans être affiché.
    assert.ok(claire.recu.includes('carte postale'));
    for (const secret of ['PRIVEE', 'Baie de Cook', 'XPF', '14500', '2026-05-22', 'invite_code', 'exemple.test'])
      assert.ok(!claire.recu.includes(secret), `fuite : ${secret}`);
    assert.ok(claire.demandes.filter((x) => /rest\/v1/.test(x)).every((x) => /rpc\/tere_follow_/.test(x)), 'une table a été lue');

    // Android : installable, la nuit, et sans réseau on garde les dernières nouvelles.
    const denis = await visiteur('dark', 'petit');
    await denis.goto(`${APP}/suivre/${token}`);
    await denis.getByText('Alice et Bob').waitFor();
    assert.match(await denis.locator('link[rel=manifest]').getAttribute('href'), /suivre\.webmanifest/);
    await jusqua(() => denis.evaluate(() => [...document.querySelectorAll('img')].some((i) => i.src.startsWith('blob:') && i.naturalWidth > 100)), 'photo affichée la nuit');
    // Téléphone en mode nuit : la page des proches s'ouvre quand même en clair.
    assert.equal(await denis.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(251, 246, 236)');
    await capture(denis, 'lot13-proches-petit');
    await denis.getByRole('button', { name: 'Passer en sombre' }).click();
    await denis.getByRole('radio', { name: 'Prévu' }).click();
    await capture(denis, 'lot17-prevu-nuit');
    await jusqua(() => denis.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'réserve hors ligne prête', 20000);
    await denis.context().setOffline(true);
    await denis.goto(`${APP}/suivre`); // l'icône de l'écran d'accueil
    await denis.getByText('Hors ligne, dernières nouvelles reçues').waitFor();
    await denis.getByText('On dirait une carte postale !').waitFor();
    await denis.context().setOffline(false);

    // L'itinéraire se cache d'un geste.
    await a.goto(`${APP}/proches`);
    await a.getByRole('switch', { name: 'Montrer tout l’itinéraire' }).click();
    await jusqua(async () => !(await sql('select programme from tere_follow_links'))[0].programme, 'itinéraire caché');
    await capture(a, 'lot17-reglages');
    await claire.reload();
    await claire.getByText('2 journées racontées, 3 photos').waitFor();
    assert.equal(await claire.getByRole('radio', { name: 'Prévu' }).count(), 0);

    // Une journée retirée disparaît, puis le lien coupé ferme tout.
    await a.getByRole('switch', { name: 'Jeudi 7 mai' }).click();
    await jusqua(async () => (await sql('select 1 from tere_published where deleted_at is null')).length === 1, 'journée retirée');
    await claire.reload();
    await claire.getByText('1 journée racontée, 1 photo').waitFor();
    await a.getByRole('button', { name: 'Couper le lien' }).click();
    await a.getByRole('button', { name: 'Couper', exact: true }).click();
    await a.getByRole('button', { name: 'Créer le lien' }).waitFor();
    await claire.reload();
    await claire.getByText('Ce lien ne marche plus').waitFor();
    return [a, p, claire, denis, icone, autre];
  },

  async 'supprimer des idées en lot'(b) {
    const { u } = await semer();
    await sql(`insert into tere_items (id, couple_id, created_by, trip_id, type, title, status, details) select gen_random_uuid(), t.couple_id, t.created_by, t.id, 'activite', 'Idée d’exemple ' || n, 'idee', jsonb_build_object('ile', case when n <= 150 then 'tahiti' else 'moorea' end) from tere_trips t, generate_series(1, 200) n`);
    const vivantes = async () => Number((await sql(`select count(*) n from tere_items where title like 'Idée d’exemple%' and deleted_at is null`))[0].n);
    assert.equal(await vivantes(), 200, u(1));
    const a = await ouvrir(b, alice);
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    await a.getByRole('tab', { name: 'Idées' }).click();
    await a.getByRole('switch', { name: /^Coup de cœur/ }).first().click();
    // Un filtre par île protège le reste, et les idées aimées peuvent être gardées.
    await a.getByRole('radio', { name: 'Tahiti', exact: true }).click();
    await a.getByRole('button', { name: 'Trier et supprimer' }).click();
    await a.getByRole('button', { name: 'Tout cocher' }).click();
    await a.getByRole('checkbox').nth(2).click();
    await capture(a, 'lot11-trier');
    await a.getByRole('button', { name: 'Supprimer (149)' }).click();
    await a.getByText('Supprimer 149 idées ?').waitFor();
    await a.getByRole('button', { name: 'Supprimer', exact: true }).last().click();
    await a.getByText('149 idées supprimées').waitFor();
    await jusqua(async () => (await vivantes()) === 51, 'suppression envoyée');
    await capture(a, 'lot11-supprimees');
    await a.getByRole('button', { name: 'Annuler la suppression' }).click();
    await jusqua(async () => (await vivantes()) === 200, 'suppression annulée');

    await p.getByRole('tab', { name: 'Idées' }).click();
    await p.getByRole('button', { name: 'Trier et supprimer' }).click();
    // Les idées restaurées arrivent par paquets : cocher seulement une fois la liste complète.
    await jusqua(async () => {
      await p.getByRole('button', { name: 'Celles sans cœur' }).click();
      return (await p.getByRole('button', { name: 'Supprimer (199)' }).count()) === 1;
    }, 'liste complète chez Bob', 20000);
    await capture(p, 'lot11-trier-nuit');
    await p.getByRole('button', { name: 'Supprimer (199)' }).click();
    await p.getByRole('button', { name: 'Supprimer', exact: true }).last().click();
    await jusqua(async () => (await vivantes()) === 1, 'il ne reste que l’idée aimée');
    return [a, p];
  },

  async 'favoris Google Maps'(b) {
    await semer();
    const a = await ouvrir(b, alice);
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    const etoile = (name, lng, lat) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { google_maps_url: 'http://maps.google.com/?cid=' + Math.round(-lng * 1e6), location: { name, address: 'Exemple' } } });
    const zip = Buffer.from(
      zipSync({
        'Takeout/Maps (vos adresses)/Adresses enregistrées.json': strToU8(JSON.stringify({ type: 'FeatureCollection', features: [etoile('Plage de Temae', -149.7605, -17.4985), etoile('Notre coin d’exemple', -149.8, -17.55), etoile('Musée du Louvre', 2.337, 48.861)] })),
        'Takeout/Enregistré/Envies.csv': strToU8('Titre,Note,URL,Commentaire\nDécor d’exemple,à voir,"https://www.google.com/maps/search/-17.538848,-149.56729",\n'),
      }),
    );
    const choisir = async (x) => {
      const [f] = await Promise.all([x.waitForEvent('filechooser'), x.getByRole('button', { name: 'Choisir le fichier' }).click()]);
      await f.setFiles({ name: 'takeout.zip', mimeType: 'application/zip', buffer: zip });
      await x.getByText('1 favori hors de Polynésie').waitFor();
    };
    await a.getByRole('tab', { name: 'Idées' }).click();
    await a.getByRole('button', { name: 'Favoris Google Maps' }).click();
    await a.getByText('Google te laisse exporter').waitFor();
    await capture(a, 'lot10-favoris');
    await choisir(a);
    await capture(a, 'lot10-favoris-choix');
    await a.getByRole('checkbox', { name: 'Notre coin d’exemple' }).click();
    await a.getByRole('button', { name: 'Ajouter 2 coups de cœur' }).click();
    await a.getByText('2 coups de cœur ajoutés').waitFor();
    await jusqua(async () => (await sql(`select 1 from tere_items i join tere_likes l on l.item_id = i.id where i.title in ('Plage de Temae', 'Décor d’exemple') and i.status = 'idee' and i.starts_at is null and i.lat is not null`)).length === 2, 'favoris devenus idées aimées');

    // Bob importe le même fichier : son cœur rejoint celui d'Alice, sans doublon.
    await p.getByRole('tab', { name: 'Idées' }).click();
    await p.getByText('Notre coin d’exemple').or(p.getByText('Plage de Temae')).first().waitFor();
    await p.getByRole('button', { name: 'Favoris Google Maps' }).click();
    await choisir(p);
    await p.getByText('Déjà dans vos idées').first().waitFor();
    await capture(p, 'lot10-favoris-nuit');
    await p.getByRole('button', { name: 'Ajouter 3 coups de cœur' }).click();
    await p.getByText('3 coups de cœur ajoutés').waitFor();
    await jusqua(async () => Number((await sql(`select count(*) n from tere_likes l join tere_items i on i.id = l.item_id where i.title = 'Plage de Temae'`))[0].n) === 2, 'double cœur');
    assert.equal((await sql(`select 1 from tere_items where title = 'Plage de Temae'`)).length, 1);
    return [a, p];
  },

  async 'explorer une île'(b) {
    const { u } = await semer();
    const a = await ouvrir(b, alice);
    const p = await ouvrir(b, bob, { format: 'petit', theme: 'dark' });
    const prete = (x) => x.getByLabel('Chargement de la carte').waitFor({ state: 'detached' });

    // Depuis la carte illustrée : l'île s'ouvre avec ses rues et ses lieux.
    await a.getByRole('radio', { name: 'Carte' }).click();
    await capture(a, 'lot9-carte');
    await a.getByRole('button', { name: 'Explorer', exact: true }).click();
    await a.getByRole('radio', { name: 'Moʻorea' }).click();
    await prete(a);
    await a.waitForTimeout(1200);
    await capture(a, 'lot9-explorer');

    await a.getByRole('radio', { name: 'Tahiti' }).click();
    await prete(a);
    await a.waitForTimeout(1500);
    await capture(a, 'lot9-tahiti');
    await a.getByRole('radio', { name: 'Moʻorea' }).click();
    await prete(a);

    // Les magasins, et ce qui manquait à Hitiaʻa.
    await a.getByRole('radio', { name: 'Tahiti' }).click();
    await prete(a);
    await a.getByRole('button', { name: 'Chercher' }).click();
    await a.getByLabel('Chercher un lieu').fill('plage hitiaa');
    await a.getByRole('button', { name: /Atioropaʻa/ }).click();
    await a.waitForTimeout(900);
    await capture(a, 'lot10-hitiaa');
    await a.getByRole('button', { name: 'Fermer' }).click();
    await a.getByRole('radio', { name: 'Magasins' }).click();
    await a.getByRole('button', { name: 'Chercher' }).click();
    await a.getByLabel('Chercher un lieu').fill('vetements');
    await a.waitForTimeout(500);
    await capture(a, 'lot10-magasins');
    await a.getByLabel('Chercher un lieu').fill('');
    await a.getByRole('button', { name: 'Carte' }).click();
    await a.getByRole('radio', { name: 'Moʻorea' }).click();
    await prete(a);

    // Chercher sans accent, ouvrir la fiche, choisir le jour.
    await a.getByRole('button', { name: 'Chercher' }).click();
    await a.getByRole('radio', { name: 'Manger' }).click();
    await a.getByLabel('Chercher un lieu').fill('pizza');
    await a.getByRole('button', { name: /pizza/i }).first().waitFor();
    await capture(a, 'lot9-chercher');
    await a.getByRole('button', { name: /pizza/i }).first().click();
    await a.waitForTimeout(900);
    await capture(a, 'lot9-fiche');
    const titre = await a.getByRole('heading').last().innerText();
    await a.getByRole('button', { name: 'Choisir le jour' }).click();
    await a.getByRole('button', { name: 'Placer le lundi 8 mai' }).first().click();
    await jusqua(async () => (await sql(`select 1 from tere_items where title = $1 and type = 'repas' and starts_at = '2028-05-08' and stage_id = $2 and lat is not null and details->>'osm' is not null`, [titre, u(11)])).length === 1, 'restaurant placé dans l’étape');

    // Chez Bob, de nuit : le lieu a son cœur sur la carte, et le toucher ouvre sa fiche.
    await p.goto(`${APP}/etape/${u(11)}`);
    await p.getByRole('button', { name: 'Explorer Moʻorea sur la carte' }).click();
    await prete(p);
    await p.waitForTimeout(1200);
    await capture(p, 'lot9-explorer-nuit');

    // Toucher une pastille sur la carte, puis un appui long pour un lieu qui manque.
    await p.getByRole('button', { name: 'Chercher' }).click();
    await p.getByLabel('Chercher un lieu').fill('aeroport');
    await p.getByRole('button', { name: /Aéroport/ }).first().click();
    await p.waitForTimeout(900);
    const zone = await p.locator('.maplibregl-canvas').boundingBox();
    const cible = { x: zone.x + zone.width / 2, y: zone.y + zone.height * 0.26 };
    await p.getByRole('button', { name: 'Fermer' }).click();
    await p.getByRole('button', { name: 'Avis et photos Google' }).waitFor({ state: 'detached' });
    await p.touchscreen.tap(cible.x, cible.y);
    await p.getByRole('button', { name: 'Avis et photos Google' }).waitFor();
    await p.getByRole('button', { name: 'Fermer' }).click();
    const doigt = await p.context().newCDPSession(p);
    await doigt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: zone.y + 330 }] });
    await p.waitForTimeout(750);
    await doigt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.getByText('Ajouter ce lieu').waitFor();
    await p.waitForTimeout(700);
    await p.getByText('Ajouter ce lieu').waitFor();
    await p.getByRole('button', { name: 'Garder l’idée' }).click();
    await p.getByText('Donne-lui un nom.').waitFor();
    await p.getByRole('textbox', { name: 'Nom' }).fill('Notre plage d’exemple');
    await capture(p, 'lot9-ajouter-nuit');
    await p.getByRole('button', { name: 'Garder l’idée' }).click();
    await jusqua(async () => (await sql(`select 1 from tere_items where title = 'Notre plage d’exemple' and starts_at is null and status = 'idee' and lat between -17.62 and -17.45`)).length === 1, 'lieu posé à la main');

    // Une carte déjà ouverte marche sans réseau ; une autre le dit, puis « Tout télécharger » la ramène.
    await p.context().setOffline(true);
    await p.getByRole('radio', { name: 'Fakarava' }).click();
    await p.getByText('Carte pas encore sur ce téléphone').waitFor();
    await p.getByRole('radio', { name: 'Moʻorea' }).click();
    await prete(p);
    await p.getByRole('button', { name: 'Zoomer', exact: true }).waitFor();
    await p.context().setOffline(false);
    await p.goto(`${APP}/pret`);
    await p.getByRole('button', { name: 'Tout télécharger' }).click();
    await p.getByText('Rues, sentiers et lieux, sur ce téléphone').waitFor();
    await p.context().setOffline(true);
    await p.goto(`${APP}/explorer?ile=fakarava`).catch(() => {});
    await prete(p);
    await p.waitForTimeout(1500);
    await capture(p, 'lot9-atoll-nuit');
    await p.getByRole('button', { name: 'Chercher' }).click();
    await p.getByText(/^\d\d lieux/).waitFor();
    await p.getByRole('button', { name: 'Carte' }).click();
    assert.equal(await p.getByText('Carte pas encore sur ce téléphone').count(), 0);
    await p.context().setOffline(false);
    return [a, p];
  },

  async 'animations'(b) {
    await semer();
    const a = await ouvrir(b, alice, { animations: true });
    await a.getByRole('button', { name: /^Tahiti, 4 au/ }).waitFor();
    await a.waitForTimeout(1200);
    const cdp = await a.context().newCDPSession(a);
    const doigt = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }] });
    const synchros = () => a.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('/rest/') && !r.name.includes('/events')).length);
    const tirer = async () => {
      await doigt('touchStart', 260);
      for (let y = 275; y <= 440; y += 15) await doigt('touchMove', y);
      await a.waitForTimeout(80);
    };
    // Tout en haut, tirer lance une synchro. Au milieu de la liste, c'est un défilement ordinaire.
    const avant = await synchros();
    await tirer();
    await capture(a, 'lot8-vague', { controle: false });
    await doigt('touchEnd');
    await jusqua(async () => (await synchros()) > avant, 'la vague actualise');
    await a.waitForTimeout(1200);
    await a.getByRole('button', { name: 'Changer l’ordre' }).scrollIntoViewIfNeeded();
    await a.waitForTimeout(300);
    const milieu = await synchros();
    await tirer();
    await doigt('touchEnd');
    await a.waitForTimeout(900);
    assert.equal(await synchros(), milieu, 'pas de synchro en remontant la liste');

    // L'étape ajoutée vient se poser sous les yeux.
    await a.getByRole('button', { name: 'Ajouter une étape' }).click();
    await a.getByRole('radio', { name: /^Huahine,/ }).click();
    await a.getByRole('button', { name: 'Ajouter l’étape' }).click();
    const carte = a.getByRole('button', { name: /^Huahine, / });
    await carte.waitFor();
    await jusqua(async () => { const r = await carte.boundingBox(); return r && r.y > 40 && r.y + r.height < 790; }, 'nouvelle étape visible');
    await jusqua(async () => !a.url().includes('nouvelle='), 'animation terminée');
    await capture(a, 'lot8-pose');

    // L'ouverture ne bloque rien : on touche un onglet pendant qu'elle joue.
    await a.reload();
    await a.getByRole('tab', { name: 'Budget' }).waitFor();
    await a.getByRole('tab', { name: 'Budget' }).click();
    await a.getByRole('button', { name: 'Ajouter une dépense' }).waitFor();
    return [a];
  },
};

const filtre = process.argv[2]?.toLowerCase();
await demarrer();
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
let echecs = 0;
// « FILE=1/3 » joue un parcours sur trois : voir e2e/tout.sh.
const [rang, total] = (process.env.FILE ?? '0/1').split('/').map(Number);
for (const [n, [nom, jouer]] of Object.entries(parcours).entries()) {
  if (n % total !== rang) continue;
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
    for (const [n, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: `/tmp/echec-${nom.replaceAll(' ', '-')}-${n}.png` }).catch(() => {});
  }
  for (const c of browser.contexts()) await c.close();
}
await browser.close();
await arreter();
process.exit(echecs ? 1 : 0);
