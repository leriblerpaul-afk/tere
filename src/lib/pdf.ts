/** Un PDF dont chaque page est une image JPEG pleine page. Écrit à la main : une bibliothèque pèserait plus lourd que l'app. */
export interface PageJpeg {
  jpeg: Uint8Array;
  largeur: number;
  hauteur: number;
}
/** A4 en points. */
export const A4 = { w: 595.28, h: 841.89 };

export function pdfDepuisImages(pages: PageJpeg[], titre: string): Uint8Array<ArrayBuffer> {
  const morceaux: Uint8Array[] = [];
  const positions: number[] = [];
  let taille = 0;
  const octets = (b: Uint8Array) => {
    morceaux.push(b);
    taille += b.length;
  };
  const texte = (s: string) => octets(Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff));
  const objet = (n: number, corps: () => void) => {
    positions[n] = taille;
    texte(`${n} 0 obj\n`);
    corps();
    texte('\nendobj\n');
  };
  // Titre en UTF-16, écrit en hexadécimal : les macrons et la ʻeta passent.
  const hexa = `FEFF${Array.from({ length: titre.length }, (_, i) => titre.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')).join('')}`;
  texte('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  objet(1, () => texte('<< /Type /Catalog /Pages 2 0 R >>'));
  objet(2, () => texte(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + 3 * i} 0 R`).join(' ')}] >>`));
  objet(3, () => texte(`<< /Title <${hexa}> /Producer (Tere) >>`));
  pages.forEach((p, i) => {
    const n = 4 + 3 * i;
    const dessin = `q ${A4.w} 0 0 ${A4.h} 0 0 cm /P Do Q`;
    objet(n, () => texte(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
    objet(n + 1, () => texte(`<< /Length ${dessin.length} >>\nstream\n${dessin}\nendstream`));
    objet(n + 2, () => {
      texte(`<< /Type /XObject /Subtype /Image /Width ${p.largeur} /Height ${p.hauteur} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      octets(p.jpeg);
      texte('\nendstream');
    });
  });
  const table = taille;
  const total = positions.length;
  texte(`xref\n0 ${total}\n0000000000 65535 f \n${positions.slice(1).map((x) => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}`);
  texte(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const out = new Uint8Array(taille);
  let o = 0;
  for (const m of morceaux) {
    out.set(m, o);
    o += m.length;
  }
  return out;
}
