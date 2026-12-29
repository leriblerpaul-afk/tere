import { FONTS } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import type { TripFile } from '@/data/files';
import type { Stage } from '@/data/tables';
import { VAA } from '@/design/ciel';
import { motifPaths } from '@/design/motifs';
import { cadrer, courbe, formes, marques, pointEtape, troncons, versEcran, vueDuVoyage } from '@/domain/carte';
import { INTERLIGNE, LARGEUR, PAGE, type Cadre, type PageLivre } from '@/domain/livre';

import { daysBetween, longDate, nightsLabel, rangeLabel } from './dates';
import { localUri, shareBlob } from './files.web';
import { pdfDepuisImages, type PageJpeg } from './pdf';

export const LIVRE_POSSIBLE: boolean = true;
export interface Livre {
  pdf: Blob;
  /** Petites images des pages, à montrer à l'écran. */
  apercus: string[];
}

const PAPIER = '#FBF6EC';
const ENCRE = '#0E2F33';
const DOUX = '#48605F';
const FIL = '#B9AD93';
const MER = { mer: '#006D77', recif: '#5CC8C2', terre: '#F3E7C8', trait: '#FBF6EC', route: '#F9C24D' };
/** 187 points par pouce : net à l'impression, et une seule page à la fois en mémoire. */
const NET = 2.6;
type G = CanvasRenderingContext2D;

const police = (famille: string, taille: number) => `${taille}px "${famille}", sans-serif`;
const TEXTE = police(FONTS.regular, 14);

async function polices() {
  await Promise.all([FONTS.title, FONTS.heading, FONTS.regular, FONTS.bold].map((f) => document.fonts.load(police(f, 20)).catch(() => []))).catch(() => {});
}

function contexte(w: number, h: number): { toile: HTMLCanvasElement; g: G } {
  const toile = document.createElement('canvas');
  toile.width = w;
  toile.height = h;
  const g = toile.getContext('2d');
  if (!g) throw new Error('Ce navigateur ne peut pas dessiner le livre.');
  return { toile, g };
}

/** Coupe un texte en lignes, avec la vraie largeur des lettres. Un mot trop long est coupé, jamais débordé. */
function couperAvec(g: G, texte: string, largeur: number): string[] {
  const out: string[] = [];
  let ligne = '';
  for (let mot of texte.split(/ +/)) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (g.measureText(essai).width <= largeur) {
      ligne = essai;
      continue;
    }
    if (ligne) out.push(ligne);
    while (g.measureText(mot).width > largeur) {
      let n = mot.length - 1;
      while (n > 1 && g.measureText(mot.slice(0, n)).width > largeur) n--;
      out.push(mot.slice(0, n));
      mot = mot.slice(n);
    }
    ligne = mot;
  }
  if (ligne) out.push(ligne);
  return out;
}
export async function mesureur(): Promise<(texte: string, largeur: number) => string[]> {
  await polices();
  const { g } = contexte(1, 1);
  g.font = TEXTE;
  return (t, l) => couperAvec(g, t, l);
}

function ecrire(g: G, texte: string, x: number, y: number, famille: string, taille: number, couleur: string, align: CanvasTextAlign = 'left') {
  g.font = police(famille, taille);
  g.fillStyle = couleur;
  g.textAlign = align;
  g.fillText(texte, x, y);
}
/** Grand titre : il rapetisse un peu, puis passe à la ligne. Renvoie le bas du texte. */
function titre(g: G, texte: string, x: number, y: number, taille: number, couleur: string, largeur = LARGEUR): number {
  g.font = police(FONTS.title, taille);
  const t = Math.max(taille * 0.6, Math.min(taille, (taille * largeur) / g.measureText(texte).width));
  g.font = police(FONTS.title, t);
  const lignes = couperAvec(g, texte, largeur);
  lignes.forEach((l, i) => ecrire(g, l, x, y + i * t * 1.08, FONTS.title, t, couleur));
  return y + (lignes.length - 1) * t * 1.08;
}
function couture(g: G, x0: number, x1: number, y: number, couleur = FIL) {
  g.save();
  g.strokeStyle = couleur;
  g.lineWidth = 1.2;
  g.setLineDash([6, 4.5]);
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();
  g.restore();
}
function motif(g: G, island: string, x: number, y: number, taille: number, cousu = false) {
  const i = ile(island);
  const p = motifPaths(i.motif);
  const forme = new Path2D(p.forme);
  g.save();
  g.translate(x, y);
  g.scale(taille / 224, taille / 224);
  if (cousu) {
    g.lineJoin = 'round';
    g.globalAlpha = 0.6;
    g.strokeStyle = i.encre;
    g.lineWidth = 9;
    g.setLineDash([3.4, 3]);
    g.stroke(forme);
    g.globalAlpha = 1;
    g.setLineDash([]);
    g.strokeStyle = i.fond;
    g.lineWidth = 7.4;
    g.stroke(forme);
  }
  g.fillStyle = i.encre;
  g.fill(forme);
  g.fillStyle = i.fond;
  g.fill(new Path2D(p.coupes));
  g.restore();
}
function motifSurPapier(g: G, island: string, x: number, y: number, taille: number) {
  const i = ile(island);
  const p = motifPaths(i.motif);
  g.save();
  g.translate(x, y);
  g.scale(taille / 224, taille / 224);
  g.fillStyle = i.fond;
  g.fill(new Path2D(p.forme));
  g.fillStyle = PAPIER;
  g.fill(new Path2D(p.coupes));
  g.restore();
}
function medaillon(g: G, island: string, x: number, y: number, r: number, bord: string) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = ile(island).fond;
  g.fill();
  motif(g, island, x, y, r * 1.72);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.strokeStyle = bord;
  g.lineWidth = 1.6;
  g.stroke();
}
const fond = (g: G, couleur: string) => {
  g.fillStyle = couleur;
  g.fillRect(0, 0, PAGE.w, PAGE.h);
};

function image(uri: string): Promise<HTMLImageElement> {
  return new Promise((ok, non) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => non(new Error('Une photo est illisible.'));
    i.src = uri;
  });
}
async function photo(g: G, { photo: f, x, y, w, h }: Cadre<TripFile>) {
  g.fillStyle = '#EFE7D6';
  g.fillRect(x, y, w, h);
  const uri = localUri(f.id, f.mime);
  const i = uri ? await image(uri).catch(() => null) : null;
  if (!i) return;
  // Les proportions rangées peuvent manquer : on remplit alors le cadre sans déformer.
  const k = Math.max(w / i.naturalWidth, h / i.naturalHeight);
  const sw = w / k;
  const sh = h / k;
  g.drawImage(i, (i.naturalWidth - sw) / 2, (i.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

const nuits = (s: Stage) => daysBetween(s.arrive_on, s.depart_on);
/** Les couleurs de la couverture : l'île où vous restez le plus longtemps. */
const ilePhare = (stages: Stage[]) => [...stages].sort((a, b) => nuits(b) - nuits(a))[0]?.island ?? 'tahiti';
const majuscule = (t: string) => t.replace(/^./, (x) => x.toUpperCase());
const annee = (d: string) => d.slice(0, 4);

function carte(g: G, page: Extract<PageLivre, { genre: 'carte' }>) {
  fond(g, MER.mer);
  const y0 = 150;
  const h = PAGE.h - y0 - 40;
  const v = page.stages.length > 1 ? vueDuVoyage(page.stages, PAGE.w, h) : cadrer({ x0: pointEtape(page.stages[0]).x - 30, y0: pointEtape(page.stages[0]).y - 30, x1: pointEtape(page.stages[0]).x + 30, y1: pointEtape(page.stages[0]).y + 30 }, PAGE.w, h);
  g.save();
  g.translate(PAGE.w / 2, y0 + h / 2);
  g.scale(v.k, v.k);
  g.translate(-v.x, -v.y);
  g.lineJoin = 'round';
  const vues = new Set(page.stages.map((s) => s.island));
  for (const sorte of ['recif', 'terre'] as const)
    for (const f of formes().filter((x) => x.sorte === sorte)) {
      const p = new Path2D(f.d);
      const la = sorte === 'terre' && !!f.ile && vues.has(f.ile);
      const couleur = sorte === 'recif' ? MER.recif : la ? ile(f.ile!).fond : MER.terre;
      g.fillStyle = couleur;
      g.fill(p);
      g.strokeStyle = la ? MER.trait : couleur;
      g.lineWidth = 1.1 / v.k;
      g.stroke(p);
    }
  g.restore();
  g.save();
  g.translate(0, y0);
  const at = (p: { x: number; y: number }) => versEcran(p, v, PAGE.w, h);
  g.strokeStyle = MER.route;
  g.lineCap = 'round';
  for (const t of troncons(page.stages, page.items)) {
    g.lineWidth = t.mode === 'avion' ? 2.2 : 2.8;
    g.setLineDash(t.mode === 'avion' ? [10, 7] : [1, 6]);
    g.beginPath();
    courbe(at(t.de), at(t.vers), t.mode).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
  }
  g.setLineDash([]);
  for (const m of marques(page.stages, v, PAGE.w, h).filter((x) => x.etapes.length)) {
    if (Math.hypot(m.at.x - m.vrai.x, m.at.y - m.vrai.y) > 16) {
      g.strokeStyle = MER.trait;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(m.vrai.x, m.vrai.y);
      g.lineTo(m.at.x, m.at.y);
      g.stroke();
    }
    medaillon(g, m.id, m.at.x, m.at.y, 19, MER.trait);
    g.lineJoin = 'round';
    g.font = police(FONTS.bold, 14);
    g.textAlign = 'center';
    g.strokeStyle = MER.mer;
    g.lineWidth = 5;
    g.strokeText(m.ile.nom, m.at.x, m.at.y + 36);
    ecrire(g, m.ile.nom, m.at.x, m.at.y + 36, FONTS.bold, 14, MER.trait, 'center');
  }
  g.restore();
  titre(g, 'Notre route', PAGE.marge, 96, 46, MER.trait);
  ecrire(g, 'Fond de carte © les contributeurs d’OpenStreetMap', PAGE.marge, PAGE.h - 28, FONTS.regular, 9.5, MER.trait);
}

function entete(g: G, texte: string, sous: string, island: string | null) {
  titre(g, texte, PAGE.marge, PAGE.haut + 22, 30, ENCRE, LARGEUR - 56);
  ecrire(g, sous, PAGE.marge, PAGE.haut + 44, FONTS.bold, 14, '#006D77');
  if (island) medaillon(g, island, PAGE.w - PAGE.marge - 21, PAGE.haut + 20, 21, FIL);
  couture(g, PAGE.marge, PAGE.w - PAGE.marge, PAGE.haut + 57);
}

async function dessiner(g: G, page: PageLivre, numero: number | null) {
  g.textBaseline = 'alphabetic';
  if (page.genre === 'couverture') {
    const id = ilePhare(page.stages);
    const i = ile(id);
    fond(g, i.fond);
    motif(g, id, PAGE.w / 2, 300, 500, true);
    const bas = titre(g, page.titre, PAGE.marge, 634, 62, i.encre);
    ecrire(g, page.prenoms, PAGE.marge, bas + 36, FONTS.bold, 21, i.encre);
    ecrire(g, `${rangeLabel(page.de, page.a)} ${annee(page.a)}`, PAGE.marge, bas + 62, FONTS.regular, 17, i.encre);
    return;
  }
  if (page.genre === 'carte') return carte(g, page);
  if (page.genre === 'etape') {
    const s = page.stage;
    const i = ile(s.island);
    fond(g, i.fond);
    motif(g, s.island, PAGE.w * 0.66, PAGE.h * 0.66, 640, true);
    ecrire(g, `Étape ${page.numero}`, PAGE.marge, 96, FONTS.bold, 17, i.encre);
    // Le titre reste au-dessus du motif, sur du tissu uni.
    const bas = titre(g, s.name, PAGE.marge, 152, 60, i.encre);
    ecrire(g, `${rangeLabel(s.arrive_on, s.depart_on)}${nuits(s) ? `, ${nightsLabel(nuits(s))}` : ''}`, PAGE.marge, bas + 32, FONTS.regular, 18, i.encre);
    return;
  }
  if (page.genre === 'fin') {
    const id = page.stage?.island ?? 'tahiti';
    const i = ile(id);
    fond(g, i.fond);
    g.save();
    g.translate(PAGE.w / 2 - 75, 300);
    g.scale(2.5, 2.5);
    g.fillStyle = i.encre;
    for (const d of [VAA.balancier, VAA.mat, VAA.voile, VAA.coque]) g.fill(new Path2D(d));
    g.restore();
    couture(g, PAGE.w / 2 - 130, PAGE.w / 2 + 130, 412, i.encre);
    ecrire(g, page.mot, PAGE.w / 2, 480, FONTS.title, 46, i.encre, 'center');
    ecrire(g, page.traduction, PAGE.w / 2, 510, FONTS.regular, 18, i.encre, 'center');
    return;
  }
  fond(g, PAPIER);
  if (numero) ecrire(g, String(numero), PAGE.w / 2, PAGE.h - 26, FONTS.bold, 11, DOUX, 'center');
  if (page.genre === 'jour') {
    if (page.suite) {
      ecrire(g, `${majuscule(longDate(page.day))}, suite`, PAGE.marge, PAGE.haut + 6, FONTS.bold, 13, DOUX);
      couture(g, PAGE.marge, PAGE.w - PAGE.marge, PAGE.haut + 16);
    } else entete(g, majuscule(longDate(page.day)), page.lieu, page.island);
    for (const c of page.cadres) await photo(g, c);
    // Une journée de mots seuls : le motif de l'île occupe le bas de la page.
    if (page.island && !page.cadres.length && (page.lignes.at(-1)?.y ?? 0) < 400) motifSurPapier(g, page.island, PAGE.w - 190, PAGE.h - 215, 330);
    for (const l of page.lignes) ecrire(g, l.texte, PAGE.marge, l.y, l.gras ? FONTS.bold : FONTS.regular, 14, ENCRE);
    return;
  }
  if (page.genre === 'reves') {
    entete(g, 'Nos rêves réalisés', page.suite ? 'Suite' : 'Ce qu’on s’était promis de vivre', null);
    for (const r of page.reves) {
      if (r.cadre) await photo(g, r.cadre);
      const x = r.cadre ? r.cadre.x + r.cadre.w + 20 : PAGE.marge;
      g.font = police(FONTS.heading, 20);
      const lignes = couperAvec(g, r.titre, PAGE.w - PAGE.marge - x).slice(0, 4);
      lignes.forEach((l, i) => ecrire(g, l, x, r.y + 24 + i * 25, FONTS.heading, 20, ENCRE));
      ecrire(g, longDate(r.day), x, r.y + 24 + lignes.length * 25, FONTS.regular, 14, DOUX);
    }
    return;
  }
  entete(g, 'Le voyage en chiffres', 'Ce que Tere a compté pour nous', null);
  const l = page.chiffres;
  const pas = Math.min(128, (PAGE.bas - PAGE.haut - 90) / Math.ceil(l.length / 2));
  l.forEach((c, i) => {
    const x = PAGE.marge + (i % 2) * (LARGEUR / 2 + 10);
    const y = PAGE.haut + 122 + Math.floor(i / 2) * pas;
    ecrire(g, c.valeur, x, y, FONTS.title, 50, ['#C92A36', '#006D77', '#2F6B3C'][i % 3]);
    g.font = police(FONTS.regular, 15);
    couperAvec(g, c.nom, LARGEUR / 2 - 20).forEach((t, k) => ecrire(g, t, x, y + 23 + k * (INTERLIGNE - 2), FONTS.regular, 15, ENCRE));
  });
}

const jpeg = (toile: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, non) => toile.toBlob((b) => (b ? ok(b) : non(new Error('Ton téléphone manque de mémoire pour fabriquer le livre. Ferme d’autres apps et réessaie.'))), 'image/jpeg', q));

/** Dessine chaque page, l'une après l'autre. Null si l'écran a été quitté entre-temps. */
export async function fabriquer(pages: PageLivre[], nom: string, avance: (n: number) => void, continuer: () => boolean): Promise<Livre | null> {
  await polices();
  const { toile, g } = contexte(Math.round(PAGE.w * NET), Math.round(PAGE.h * NET));
  const petit = contexte(420, Math.round((420 * PAGE.h) / PAGE.w));
  petit.g.imageSmoothingQuality = 'high';
  const images: PageJpeg[] = [];
  const apercus: string[] = [];
  const finir = () => {
    // Safari ne rend la mémoire d'une toile que si on la vide.
    toile.width = toile.height = petit.toile.width = petit.toile.height = 0;
  };
  try {
    for (const [n, page] of pages.entries()) {
      g.setTransform(NET, 0, 0, NET, 0, 0);
      await dessiner(g, page, n + 1);
      const b = await jpeg(toile, 0.86);
      images.push({ jpeg: new Uint8Array(await b.arrayBuffer()), largeur: toile.width, hauteur: toile.height });
      petit.g.drawImage(toile, 0, 0, petit.toile.width, petit.toile.height);
      apercus.push(URL.createObjectURL(await jpeg(petit.toile, 0.85)));
      avance(n + 1);
      if (!continuer()) {
        apercus.forEach((u) => URL.revokeObjectURL(u));
        return null;
      }
    }
    return { pdf: new Blob([pdfDepuisImages(images, nom)], { type: 'application/pdf' }), apercus };
  } finally {
    finir();
  }
}

export async function imageDe(page: PageLivre): Promise<Blob> {
  await polices();
  const { toile, g } = contexte(Math.round(PAGE.w * 2), Math.round(PAGE.h * 2));
  g.setTransform(2, 0, 0, 2, 0, 0);
  await dessiner(g, page, null);
  return jpeg(toile, 0.9);
}
export const partager = shareBlob;
export const oublier = (l: Livre): void => l.apercus.forEach((u) => URL.revokeObjectURL(u));
