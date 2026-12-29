import type { Source } from '@/data/tables';

const w = (page: string, titre: string): Source => ({ titre: `Wikipédia, ${titre}`, url: `https://fr.wikipedia.org/wiki/${page}` });

export interface Decouvertes {
  faits: string[];
  source: Source;
}

/** Une chose à savoir par semaine avant le départ. Reformulé d'après la page citée ; ne rien ajouter sans source. */
export const DECOUVERTES: Record<string, Decouvertes> = {
  tahiti: {
    faits: ['Deux volcans éteints reliés par une bande de terre, l’isthme de Taravao.', 'Son plus haut sommet, le mont Orohena, monte à 2 241 m.', 'Avec 1 042 km², c’est la plus grande île de Polynésie française.'],
    source: w('Tahiti', 'Tahiti'),
  },
  moorea: {
    faits: ['On en fait le tour en 62 km, au bord de l’eau.', 'Le chenal qui la sépare de Tahiti plonge par endroits à plus de 1 500 m.', 'Son lagon est protégé depuis 2008 comme zone humide d’importance internationale.'],
    source: w('Moorea', 'Moorea'),
  },
  huahine: {
    faits: ['Une île en deux morceaux : Huahine Nui au nord, Huahine Iti au sud.', 'Son point culminant, le mont Turi, atteint 669 m.', 'Environ 6 000 personnes y vivent, sur 74 km².'],
    source: w('Huahine', 'Huahine'),
  },
  raiatea: {
    faits: ['Une petite fleur blanche, le tiare ʻapetahi, ne pousse que sur sa montagne, le Temehani.', 'Le marae de Taputapuatea y est tenu pour l’un des plus sacrés de Polynésie.', 'Elle partage son lagon avec sa voisine Tahaʻa.'],
    source: w('Raiatea', 'Raiatea'),
  },
  tahaa: {
    faits: ['On la surnomme l’île Vanille : environ 80 % de la vanille polynésienne vient d’ici.', 'Elle est à 4,5 km de Raʻiatea, au milieu du même lagon.', 'Le mont Ōhiri, en son centre, monte à 590 m.'],
    source: w('Tahaa', 'Tahaa'),
  },
  borabora: {
    faits: ['Le mont Otemanu domine le lagon du haut de ses 727 m.', 'C’est un ancien volcan, entouré d’un lagon et d’une barrière de corail.'],
    source: w('Bora-Bora', 'Bora-Bora'),
  },
  maupiti: { faits: ['Elle se cache à une cinquantaine de kilomètres à l’ouest de Bora Bora.'], source: w('Maupiti', 'Maupiti') },
  tetiaroa: {
    faits: ['Treize motu posés sur l’eau, à 50 km au nord de Tahiti.', 'Marlon Brando la découvre en 1960 et y a vécu.'],
    source: w('Tetiaroa', 'Tetiaroa'),
  },
  rangiroa: {
    faits: ['Son lagon couvre environ 1 446 km² : c’est l’un des plus grands atolls du monde.', 'On y fait du vin : la vigne donne deux récoltes par an, au bord du lagon.', 'De novembre à février, des requins-marteaux se rassemblent à l’entrée de la passe de Tiputa.'],
    source: w('Rangiroa', 'Rangiroa'),
  },
  tikehau: {
    faits: ['Un lagon d’environ 461 km², relié à l’océan par une seule passe, Tuheiava.', 'Elle n’est qu’à 15 km de Rangiroa.'],
    source: w('Tikehau', 'Tikehau'),
  },
  fakarava: {
    faits: ['Sa passe nord, Garuae, est la plus large de Polynésie française : environ 1 600 m.', 'Avec six atolls voisins, elle forme une réserve de biosphère reconnue par l’Unesco.', 'Jusqu’à 60 km de lagon, pour seulement 16 km² de terre.'],
    source: w('Fakarava', 'Fakarava'),
  },
  nukuhiva: { faits: ['C’est la plus grande île des Marquises. Le mont Tekao y monte à 1 224 m.'], source: w('Nuku_Hiva', 'Nuku Hiva') },
  hivaoa: {
    faits: ['Paul Gauguin et Jacques Brel y ont fini leur vie. Tous deux reposent au cimetière d’Atuona.', 'Son aérodrome porte le nom de Jacques Brel.'],
    source: w('Hiva_Oa', 'Hiva Oa'),
  },
  rurutu: {
    faits: ['De juillet à octobre, les baleines à bosse viennent s’y reproduire, tout près du rivage.', 'Ses falaises de corail soulevé sont percées de grottes.'],
    source: w('Rurutu', 'Rurutu'),
  },
};
