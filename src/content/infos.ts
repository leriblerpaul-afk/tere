import type { IconName } from '@/components/Icon';
import type { Source } from '@/data/tables';

import type { Archipel } from './iles';
import { SRC } from './sources';

export interface Info {
  titre: string;
  texte: string;
  sources: Source[];
  /** Vrai seulement là : id d'île ou archipel. Sans valeur : partout. */
  ou?: string | Archipel;
  /** D'où vient l'information quand ce n'est pas une page web. */
  origine?: string;
}
export interface Rubrique {
  id: string;
  titre: string;
  icon: IconName;
  infos: Info[];
}

export const URGENCES: { num: string; titre: string; detail: string }[] = [
  { num: '15', titre: 'Samu', detail: 'Urgence médicale' },
  { num: '17', titre: 'Police ou gendarmerie', detail: 'Danger, agression, accident' },
  { num: '18', titre: 'Pompiers', detail: 'Feu, accident' },
  { num: '16', titre: 'Secours en mer', detail: 'Depuis un téléphone ; canal 16 en VHF' },
];

const i = (titre: string, texte: string, sources: Source[], ou?: string, origine?: string): Info => ({ titre, texte, sources, ou, origine });

export const RUBRIQUES: Rubrique[] = [
  {
    id: 'argent', titre: 'Argent', icon: 'wallet',
    infos: [
      i('Francs pacifiques', 'La parité avec l’euro est fixe : 1 000 XPF valent 8,38 €. Le convertisseur est dans l’onglet Budget.', [SRC.especesArgent]),
      i('Carte ou espèces', 'La carte passe dans les hôtels, chez les loueurs, à Air Tahiti, dans les clubs de plongée et dans quelques pensions. Garde toujours des espèces, surtout dans les petites îles.', [SRC.lonely]),
      i('Pourboire', 'Il n’est pas attendu. Le service est compris dans l’addition.', [SRC.tourisme, SRC.lonely]),
      i('Marchander', 'Cela ne se fait pas.', [SRC.lonely]),
      i('Taxe de séjour', 'Elle change à partir du 1er janvier 2027 et chaque commune fixe son tarif, dans une limite légale. Montant à vérifier avec l’hébergement.', [SRC.taxe]),
      i('Taxe de séjour à Fakarava', 'Le guide 2025 du service du tourisme indique 60 XPF par personne et par jour. À vérifier, car les tarifs changent en 2027.', [SRC.fakarava, SRC.taxe], 'fakarava'),
    ],
  },
  {
    id: 'sante', titre: 'Santé', icon: 'heart',
    infos: [
      i('Moustiques et dengue', 'La dengue circule. Répulsif sur la peau et moustiquaire, de jour comme de nuit. Une forte fièvre soudaine avec mal de tête : consulte vite.', [SRC.santePf, SRC.bulletin]),
      i('Ciguatera', 'Certains poissons du lagon et du récif rendent malade à cause d’une microalgue, et la cuisson n’y change rien. Demande aux habitants lesquels manger dans ce lagon.', [SRC.santePf]),
      i('Corail, coupures', 'Désinfecte tout de suite la moindre plaie, surtout après un contact avec le corail.', [SRC.santePf]),
      i('Poisson-pierre et cent-pieds', 'Garde des chaussures dans l’eau et secoue tes affaires laissées au sol.', [SRC.santePf]),
      i('Rivières et boue', 'Pas de pieds nus après la pluie, à cause de la leptospirose.', [SRC.santePf]),
      i('Eau du robinet', 'Potable à Bora Bora et dans une partie de Tahiti et de Moʻorea. Ailleurs, demande sur place ou prends de l’eau en bouteille.', [SRC.tourisme]),
      i('Eau douce rare', 'L’eau douce est précieuse aux Tuamotu. On évite de la gaspiller.', [SRC.fakarava], 'Tuamotu'),
      i('Soins sur place', 'Avec le formulaire 980-04 demandé avant le départ, la caisse polynésienne (CPS) prend en charge les soins immédiatement nécessaires.', [SRC.cleiss]),
      i('Avion après la plongée', 'Au moins 12 h après une plongée simple, 18 h après plusieurs jours de plongée, et nettement plus avec des paliers.', [SRC.plongeeAvion]),
    ],
  },
  {
    id: 'transports', titre: 'Se déplacer', icon: 'boat',
    infos: [
      i('Bagages entre les îles', 'Air Tahiti : 23 kg en soute et 5 kg en cabine. Air Moana : 23 kg en soute sauf tarif Light, 5 kg en cabine.', [SRC.airTahitiSoute, SRC.airTahitiCabine, SRC.airMoanaSoute, SRC.airMoanaCabine]),
      i('Bagages en ferry', 'Apetahi Express : deux bagages, 46 kg en tout par personne. Tauati Ferry vers Moʻorea : un bagage de 23 kg.', [SRC.ferry]),
      i('Pass Air Tahiti', '28 jours au plus, chaque île une seule fois, Société avant Tuamotu. Le billet émis ne se modifie pas.', [SRC.pass]),
      i('Conduire', 'On roule à droite. Pour la durée de validité d’un permis de métropole, vois avec le loueur : à vérifier.', [SRC.etahiti, SRC.permis]),
      i('Batteries externes', 'Toujours en cabine, jamais en soute.', [SRC.batteries]),
      i('Vélo à Rotoava', 'Vélos et scooters électriques se louent au village. L’aéroport et la passe se rejoignent par la route.', [SRC.fakarava], 'fakarava'),
    ],
  },
  {
    id: 'nature', titre: 'Lagon et nature', icon: 'mask',
    infos: [
      i('Baleines', 'Observation du 20 juillet au 20 novembre, de 7 h 30 à 17 h 30, avec un opérateur autorisé. On ne s’approche jamais à moins de 15 m à la nage. Interdit dans les lagons, les baies et les passes.', [SRC.baleines]),
      i('Crème solaire et corail', 'Cinq filtres présentent un risque pour les coraux : octocrylène, benzophénone-3, octinoxate, enzacamène et salicylate de 2-éthylhexyle. Un haut anti-UV évite la question.', [SRC.corail]),
      i('Passes', 'Le courant y est fort. On y plonge avec un club, pas seul, et sans annexe.', [SRC.fakarava], 'Tuamotu'),
      i('Fermes perlières', 'Reste loin des bouées et des lignes, même dans un chenal balisé.', [SRC.fakarava], 'Tuamotu'),
      i('Coquillages interdits', 'Triton, casque, moule géante, burgau, corail noir et tortue ne sortent pas du pays, même en souvenir.', [SRC.especes]),
      i('Rāhui', 'Certaines zones sont fermées à la pêche ou au mouillage pour laisser la nature se refaire. Les limites changent : demande à la mairie ou à ta pension.', []),
      i('Drones', 'Vol de jour, à vue, jamais au-dessus des gens ni près d’un aérodrome, avec inscription si le drone a une caméra. Règles locales à vérifier auprès de l’aviation civile.', [SRC.drone, SRC.aviation]),
    ],
  },
  {
    id: 'savoir-vivre', titre: 'Savoir-vivre', icon: 'speech',
    infos: [
      i('Marae', 'Ce sont des lieux sacrés. On reste sur les sentiers, on ne monte pas sur les pierres et on n’y inscrit rien. Pas de pique-nique, d’alcool ni de feu, et on parle bas.', [SRC.marae]),
      i('Tenue au village', 'Le maillot est pour la plage. Au village et à l’église, on se couvre.', [SRC.fakarava]),
      i('Dimanche', 'La plupart des magasins sont fermés. Fais tes courses le samedi matin.', [SRC.etahiti]),
    ],
  },
  {
    id: 'pratique', titre: 'Vie pratique', icon: 'bulb',
    infos: [
      i('Décalage horaire', 'Tahiti a 12 h de moins que Paris en été, et 11 h de moins en hiver. Les Marquises ont une demi-heure d’avance sur Tahiti.', [], undefined, 'D’après les fuseaux officiels, les mêmes que ton téléphone.'),
      i('Prises', 'Les mêmes qu’en France, en 230 V et 60 Hz.', [SRC.prises]),
      i('Prises aux Marquises', 'Même tension, mais en 50 Hz comme en France.', [SRC.prises], 'Marquises'),
      i('Internet', 'L’itinérance européenne ne s’applique pas. Vini a la couverture la plus étendue, et Vodafone est l’autre réseau.', [SRC.esim]),
      i('Vacances scolaires locales', 'Elles ne suivent pas celles de métropole et remplissent vols et pensions. Dates à vérifier avant de réserver.', [SRC.ecole]),
    ],
  },
  {
    id: 'douane', titre: 'Douane', icon: 'bag',
    infos: [
      i('À l’arrivée', 'Tout produit animal ou végétal se déclare, et le miel est interdit. Franchise de 50 000 XPF d’achats par adulte.', [SRC.biosecurite, SRC.franchisesPf]),
      i('Au retour', 'Franchise de 430 € d’achats par personne en avion, 200 cigarettes, et 1 L d’alcool fort ou 4 L de vin. Au-delà, on déclare.', [SRC.franchises]),
      i('Perles', 'Garde les factures et déclare-les si le total dépasse la franchise.', [SRC.perles]),
      i('Argent liquide', 'À déclarer à partir de 10 000 € si tu passes par un pays étranger.', [SRC.especesArgent]),
    ],
  },
];
