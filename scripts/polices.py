"""Prépare les polices embarquées (assets/fonts) à partir des fichiers de Google Fonts.

- TereTitre : Bricolage Grotesque (OFL), figée en deux graisses, renommée et complétée :
  l'ʻeta (U+02BB) manque à l'original, on lui donne le dessin de l'apostrophe culbutée (U+2018),
  qui est sa forme correcte.
- TereTexte : Alegreya Sans (OFL), qui contient déjà ʻ et les macrons, réduite aux caractères utiles,
  avec des chiffres alignés par défaut.

Usage : python3 scripts/polices.py <dossier des .ttf> assets/fonts   (pip install fonttools)
"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src, out = sys.argv[1], sys.argv[2]
UNICODES = [*range(0x20, 0x250), 0x2BB, 0x2BC, *range(0x2010, 0x2028), 0x202F, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x20AC, 0x2190, 0x2192, 0x2212, 0x2248, 0x2264, 0x2265]

def reduce(font):
    opts = subset.Options()
    opts.layout_features = ['kern', 'liga', 'tnum', 'lnum', 'ccmp', 'locl', 'mark', 'mkmk', 'calt']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=UNICODES)
    s.subset(font)

for name, wght in (('TereTitre-ExtraBold', 800), ('TereTitre-SemiBold', 650)):
    f = TTFont(f'{src}/bric.ttf')
    for t in f['cmap'].tables:
        if t.isUnicode():
            t.cmap[0x2BB] = t.cmap[0x2018]
            t.cmap[0x2BC] = t.cmap[0x2019]
    f = instancer.instantiateVariableFont(f, {'wght': wght, 'opsz': 36, 'wdth': 94})
    reduce(f)
    for r in f['name'].names:
        if r.nameID in (1, 3, 4, 6, 16):
            r.string = name if r.nameID != 1 else name.replace('-', ' ')
    f.save(f'{out}/{name}.ttf')

for w in ('Regular', 'Medium', 'Bold', 'ExtraBold'):
    f = TTFont(f'{src}/AlegreyaSans-{w}.ttf')
    # Chiffres alignés par défaut (l'original a des chiffres elzéviriens, qui dansent dans les montants).
    lnum = {}
    for rec in f['GSUB'].table.FeatureList.FeatureRecord:
        if rec.FeatureTag == 'lnum':
            for i in rec.Feature.LookupListIndex:
                for st in f['GSUB'].table.LookupList.Lookup[i].SubTable:
                    lnum.update(getattr(getattr(st, 'ExtSubTable', st), 'mapping', {}))
    for t in f['cmap'].tables:
        if t.isUnicode():
            for u in range(0x30, 0x3A):
                t.cmap[u] = lnum.get(t.cmap[u], t.cmap[u])
    for r in f['name'].names:
        if r.nameID in (1, 3, 4, 6, 16):
            r.string = f'TereTexte-{w}'
    f.save(f'{out}/TereTexte-{w}.ttf')
