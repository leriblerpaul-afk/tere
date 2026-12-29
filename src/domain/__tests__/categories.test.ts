import { emojiDe } from '@/content/emojis';
import { TACHES } from '@/content/taches';

import { categorieDe, categoriesDuVolet, CATEGORIES_TACHES, creerCategorie, ecrireTheme, lireEmoji, lireTheme, parCategorie } from '../categories';

const t = (theme: string, ref: string | null = null) => ({ theme, ref });

describe('catégories des tâches', () => {
  it('chaque tâche de départ a une catégorie connue, les réservations sont détaillées', () => {
    for (const x of TACHES) expect(lireTheme(x.theme)).not.toBeNull();
    expect(categorieDe(t('reservations', 'tere-ferry')).id).toBe('bateau');
    expect(categorieDe(t('reservations')).id).toBe('reservations');
    // Un choix fait à la main passe devant.
    expect(categorieDe(t(ecrireTheme(lireTheme('reservations')!.cat, null), 'tere-ferry')).id).toBe('reservations');
    expect(new Set(CATEGORIES_TACHES.map((c) => c.id)).size).toBe(CATEGORIES_TACHES.length);
  });
  it('emoji : celui de la tâche, sinon celui du contenu, sinon celui de la catégorie', () => {
    expect(emojiDe(t('vols|🐠', 'tere-vols'))).toBe('🐠');
    expect(emojiDe(t('sante|', 'tere-ordonnances'))).toBe('💊');
    expect(emojiDe(t('cadeaux'))).toBe('🎁');
    expect(emojiDe(t('inconnu'))).toBe('✨');
  });
  it('lit n’importe quel emoji du clavier, le dernier tapé, et rien d’autre', () => {
    for (const e of ['❤️', '👨‍👩‍👧', '🇵🇫', '👋🏽', '🏝️', '1️⃣']) expect(lireEmoji(`a ${e}`)).toBe(e);
    expect(lireEmoji('🌺🐠')).toBe('🐠');
    for (const x of ['', 'abc', '12', '|/']) expect(lireEmoji(x)).toBeNull();
  });
  it('une catégorie à vous fait l’aller-retour, même avec un nom piégé', () => {
    const c = creerCategorie('preparer', '  Lune / de | miel ', '💍')!;
    expect(c).toMatchObject({ famille: 'preparer', label: 'Lune de miel', emoji: '💍' });
    expect(lireTheme(ecrireTheme(c, '❤️'))).toEqual({ cat: c, emoji: '❤️', choisi: true });
    expect(creerCategorie('admin', '  ', '💍')).toBeNull();
    expect(lireTheme('perso/ailleurs/💍/Nom')).toBeNull();
    expect(categoriesDuVolet('preparer', [t(c.id)], c).filter((x) => x.id === c.id)).toHaveLength(1);
    expect(categoriesDuVolet('admin', [t(c.id)], lireTheme('papiers')!.cat).some((x) => x.id === c.id)).toBe(false);
    expect(parCategorie([t(c.id), t('vols'), t(ecrireTheme(c, '🐠')), t('papiers')]).map((g) => [g.cat.label, g.list.length])).toEqual([['Passeports et visas', 1], ['Vols', 1], ['Lune de miel', 2]]);
  });
});
