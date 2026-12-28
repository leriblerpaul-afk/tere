import { ILES } from '@/content/iles';
import { CIELS } from '@/design/ciel';

import { contrastRatio } from '../contrast';
import { THEMES } from '../themes';

const AA = 4.5;

describe.each(Object.values(THEMES))('thème $name', ({ colors: c }) => {
  it.each([
    ['texte sur fond', c.text, c.background],
    ['texte sur panneau', c.text, c.surface],
    ['texte sur champ', c.text, c.surfaceAlt],
    ['texte discret sur fond', c.textMuted, c.background],
    ['texte discret sur panneau', c.textMuted, c.surface],
    ['texte discret sur champ', c.textMuted, c.surfaceAlt],
    ['principal sur fond', c.primary, c.background],
    ['principal sur panneau', c.primary, c.surface],
    ['principal sur champ', c.primary, c.surfaceAlt],
    ['accent sur fond', c.accent, c.background],
    ['accent sur panneau', c.accent, c.surface],
    ['feuille sur fond', c.leaf, c.background],
    ['danger sur fond', c.danger, c.background],
    ['danger sur champ', c.danger, c.surfaceAlt],
    ['bouton principal', c.onPrimary, c.primary],
    ['bouton accent', c.onAccent, c.accent],
    ['soleil', c.onSun, c.sun],
    ['bouton feuille', c.onLeaf, c.leaf],
    ['bouton danger', c.onDanger, c.danger],
  ])('%s', (_n, fg, bg) => expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA));
});

it.each(ILES.map((i) => [i.nom, i.encre, i.fond]))('duo de couleurs de %s', (_n, a, b) => expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(AA));

it.each(Object.entries(CIELS))('texte du bandeau, %s', (_m, c) => {
  expect(contrastRatio(c.texte, c.ciel)).toBeGreaterThanOrEqual(AA);
  expect(contrastRatio('#FBF6EC', c.lagon)).toBeGreaterThanOrEqual(AA);
});
