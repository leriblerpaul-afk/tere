/** Planche de style : node --experimental-strip-types scripts/planche.mjs → docs/planche.html */
import { readFileSync, writeFileSync } from 'node:fs';
import { motifPaths } from '../src/design/motifs.ts';
import { CIELS, ETOILES, MONTAGNES, MONTAGNES_LOIN } from '../src/design/ciel.ts';

const font = (n) => `url(data:font/ttf;base64,${readFileSync(`assets/fonts/${n}.ttf`).toString('base64')})`;
const motif = (id, fond, enc, cousu = true, box = 112) => {
  const p = motifPaths(id);
  return `<svg viewBox="${-box} ${-box} ${2 * box} ${2 * box}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${
    cousu ? `<g stroke-linejoin="round" fill="none"><path d="${p.forme}" stroke="${enc}" stroke-width="9" stroke-dasharray="3.4 3" opacity=".6"/><path d="${p.forme}" stroke="${fond}" stroke-width="7.4"/></g>` : ''
  }<path d="${p.forme}" fill="${enc}"/><path d="${p.coupes}" fill="${fond}"/></svg>`;
};
const paysage = (m, x, y) => {
  const c = CIELS[m];
  return `<svg viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="360" height="200" fill="${c.ciel}"/>${
    c.etoiles ? ETOILES.map(([a, b, r]) => `<path d="M${a} ${b - r * 1.6}L${a + r * 0.5} ${b - r * 0.5}L${a + r * 1.6} ${b}L${a + r * 0.5} ${b + r * 0.5}L${a} ${b + r * 1.6}L${a - r * 0.5} ${b + r * 0.5}L${a - r * 1.6} ${b}L${a - r * 0.5} ${b - r * 0.5}Z" fill="${c.astre}"/>`).join('') : ''
  }<circle cx="${x}" cy="${y}" r="34" fill="${c.halo}"/><circle cx="${x}" cy="${y}" r="20" fill="${c.astre}"/><path d="${MONTAGNES_LOIN}" fill="${c.montagneLoin}"/><path d="${MONTAGNES}" fill="${c.montagne}"/><rect y="150" width="360" height="50" fill="${c.lagon}"/><path d="M0 157H360" stroke="${c.recif}" stroke-width="2" stroke-dasharray="14 7"/></svg>`;
};
const etape = (ile, lieu, dates, statut, prix, m, fond, enc) => `
<article class="etape" style="background:${fond};color:${enc}"><div class="tissu">${motif(m, fond, enc)}</div>
<div class="txt"><h3>${ile}</h3><p>${lieu}</p><dl><div><dt>${dates}</dt><dd>${statut}</dd></div><div class="prix"><dt>${prix}</dt><dd>pour deux</dd></div></dl></div></article>`;
const couleurs = [['Sable clair', '#FBF6EC'], ['Basalte', '#0E2F33'], ['Lagon profond', '#006D77'], ['Lagon peu profond', '#5CC8C2'], ['Hibiscus', '#C92A36'], ['Fruit mûr', '#F5A623'], ['Feuille', '#2F6B3C'], ['Nuit du Pacifique', '#0A1C33']];

writeFileSync('docs/planche.html', `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tere, planche de style</title><style>
@font-face{font-family:Titre;src:${font('TereTitre-ExtraBold')}}@font-face{font-family:Texte;src:${font('TereTexte-Regular')}}@font-face{font-family:Texte;font-weight:700;src:${font('TereTexte-Bold')}}
*{box-sizing:border-box;margin:0}body{background:#FBF6EC;color:#0E2F33;font:18px/1.35 Texte;padding:40px;max-width:1240px;margin:auto}h1,h2,h3{font-family:Titre;font-weight:400;letter-spacing:-.02em;line-height:1}h1{font-size:64px}h2{font-size:28px;margin:48px 0 18px}
.pal{display:grid;grid-template-columns:repeat(8,1fr)}.pal div{height:112px;padding:10px;font-size:15px;line-height:1.15;display:flex;flex-direction:column;justify-content:flex-end}
.trio{display:grid;grid-template-columns:repeat(3,1fr);gap:0}.trio svg{display:block;width:100%;aspect-ratio:1}
.tel{display:flex;gap:28px;flex-wrap:wrap;align-items:flex-start}.ecran{width:360px;background:#FBF6EC;border:1px solid #cfc6b2;overflow:hidden}
.ecran.nuit{background:#0A1C33;color:#F4EFE2}
.bandeau{position:relative;height:236px}.bandeau>svg{position:absolute;inset:0;width:100%;height:100%}.bandeau .t{position:absolute;left:18px;top:18px;right:70px}.bandeau h3{font-size:34px}.bandeau p{margin-top:6px}.bandeau .b{position:absolute;left:18px;right:18px;bottom:10px;color:#FBF6EC;font-weight:700}
.etape{position:relative;height:196px;overflow:hidden}.etape .tissu{position:absolute;right:-46px;top:-22px;width:240px;height:240px}.etape svg{width:100%;height:100%;display:block}.etape .txt{position:absolute;inset:16px 150px 14px 18px;display:flex;flex-direction:column}.etape h3{font-size:32px}.etape p{margin-top:4px}.etape dl{margin-top:auto;display:grid;gap:6px;line-height:1.15}.etape dt{font-weight:700}.etape dd{margin:0;font-size:16px}
.lien{display:flex;align-items:center;gap:12px;padding:12px 18px;font-size:17px}.lien i{width:2px;height:34px;background:repeating-linear-gradient(currentColor 0 6px,transparent 6px 10px)}
.gl{font-size:40px;font-family:Titre;line-height:1.1}.num{font-variant-numeric:tabular-nums lining-nums}
</style><h1>Tere</h1><p>Un tissu plié en huit, une découpe, deux couleurs.</p>
<h2>Couleurs</h2><div class="pal">${couleurs.map(([n, h], i) => `<div style="background:${h};color:${[0, 3, 5].includes(i) ? '#0E2F33' : '#FBF6EC'}"><b>${n}</b>${h}</div>`).join('')}</div>
<h2>Caractères</h2><p class="gl">Raʻiatea, Tahaʻa, Moʻorea<br>ʻ ā ē ī ō ū</p><p style="max-width:60ch;margin-top:10px">Bricolage Grotesque pour les titres : ses encoches rappellent des coups de ciseaux. Alegreya Sans pour lire : ouverte, chaleureuse, avec l’ʻeta et les macrons. <b class="num">12 000 XPF, 100,56 €</b></p>
<h2>Trois motifs</h2><div class="trio">${[['uru', '#F5A623', '#1F4A2A'], ['apetahi', '#0A1C33', '#F3E7C8'], ['corail', '#0E5C8A', '#FFC2AE']].map(([m, a, b]) => `<div style="background:${a};padding:12px">${motif(m, a, b)}</div>`).join('')}</div>
<h2>Bandeau et cartes d’étape</h2><div class="tel">
<div class="ecran"><div class="bandeau">${paysage('jour', 300, 84)}<div class="t"><h3>Dans 86 jours</h3><p>Demander l’ESTA, il reste 12 jours</p></div><div class="b">3 réservations faites sur 7</div></div>
${etape('Moʻorea', 'Baie de Cook', '4 au 8 mai, 4 nuits', 'Réservé', '612 €', 'uru', '#F5A623', '#1F4A2A')}<div class="lien"><i></i><span><b>Avion</b>, 8 h 15 à 9 h 05</span></div>${etape('Fakarava', 'Rotoava', '8 au 12 mai, 4 nuits', 'Choisi', '740 €', 'corail', '#0E5C8A', '#FFC2AE')}</div>
<div class="ecran nuit"><div class="bandeau">${paysage('nuit', 300, 58)}<div class="t" style="color:#FBF6EC"><h3>Aujourd’hui</h3><p>Dîner à 19 h, puis étoiles</p></div><div class="b">Ce soir : Rotoava</div></div>
${etape('Raʻiatea', 'Uturoa', '12 au 15 mai, 3 nuits', 'Idée', '', 'apetahi', '#F3E7C8', '#0A1C33')}<div class="lien"><i></i><span><b>Ferry</b>, 14 h à 15 h</span></div>${etape('Huahine', 'Fare', '15 au 18 mai, 3 nuits', 'Payé', '390 €', 'fougere', '#2F6B3C', '#DDEBC8')}</div>
<div class="ecran"><div class="bandeau">${paysage('couchant', 300, 108)}<div class="t" style="color:#1C1420"><h3>Aujourd’hui</h3><p>Coucher du soleil à 17 h 55</p></div><div class="b">Demain : avion à 8 h 15</div></div>
${etape('Tahaʻa', 'Haamene', '18 au 20 mai, 2 nuits', 'Choisi', '280 €', 'vanille', '#F3D9A0', '#5B2E1A')}</div></div></html>`);
