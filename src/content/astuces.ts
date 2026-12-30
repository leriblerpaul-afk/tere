import type { Source } from '@/data/tables';

import type { Archipel } from './iles';
import { SRC } from './sources';

export interface Astuce {
  titre: string;
  texte: string;
  sources: Source[];
  /** Vrai seulement là : id d'île ou archipel. Sans valeur : partout. */
  ou?: string | Archipel;
}
export interface ThemeAstuces {
  id: string;
  titre: string;
  astuces: Astuce[];
}

/** Date de lecture de toutes les pages citées ici. */
export const ASTUCES_LE = '2026-12-30';

/** Les cinq à connaître avant d'atterrir. Chacune est expliquée et sourcée plus bas. */
export const ESSENTIEL = [
  'Tutoie tout le monde.',
  'Dis bonjour à la salle entière, même dans une petite épicerie.',
  'Laisse tes chaussures à la porte.',
  'Couvre-toi en fin de journée sur la plage, à cause des nonos.',
  'Ne jette jamais un collier devant la personne qui te l’a offert.',
];

const a = (titre: string, texte: string, sources: Source[], ou?: string): Astuce => ({ titre, texte, sources, ou });

/** Usages et pièges peu connus en France. Reformulé d'après les pages citées ; ne rien ajouter sans source. */
export const ASTUCES: ThemeAstuces[] = [
  {
    id: 'parler', titre: 'Se parler',
    astuces: [
      a('Tutoie tout le monde', 'Le serveur, le médecin, le douanier : le « tu » est la norme et n’a rien de familier. Le « vous » peut passer pour froid, voire hautain. Avec une personne âgée ou à un guichet officiel, commence poliment et suis le ton qu’on te donne.', [SRC.edt, SRC.codes, SRC.femmexpat, SRC.lettreB]),
      a('Dis bonjour en entrant, à tout le monde', 'Dans une petite boutique ou une salle d’attente, on salue toutes les personnes présentes, en les regardant. Entrer sans un mot se remarque.', [SRC.codes, SRC.evaneos]),
      a('Deux sourcils qui se lèvent, c’est oui', 'La réponse est déjà donnée, pas besoin de répéter la question. Un petit « mmm » veut dire oui aussi.', [SRC.edt, SRC.overblog]),
      a('« Je suis fiu »', 'Ras-le-bol, lassitude, plus envie : le mot dit tout ça, sans agressivité. Quand quelqu’un est fiu, on n’insiste pas et on revient plus tard.', [SRC.mentalite]),
      a('Un « oui » peut vouloir dire « on verra »', 'Dire non en face met mal à l’aise. Un oui un peu vague sert parfois à ne pas te vexer.', [SRC.mentalite]),
      a('Baisse d’un ton', 'Hausser la voix est mal perçu et ne débloque rien. Le calme et le sourire marchent mieux.', [SRC.codes]),
      a('Un silence n’est pas un malaise', 'On peut rester longtemps ensemble sans parler. Rien ne t’oblige à combler.', [SRC.mentalite]),
      a('Mama et papa, pas mamie et papi', 'C’est la façon respectueuse de s’adresser aux personnes âgées, même sans les connaître.', [SRC.habitudes, SRC.icila]),
      a('Popaʻā, c’est toi', 'Le mot désigne les Occidentaux, et donc les gens de métropole. En général, ce n’est pas une insulte.', [SRC.overblog, SRC.traduction]),
      a('Trois mots changent l’accueil', 'ʻIa ora na pour bonjour, māuruuru pour merci, nānā pour au revoir. Même mal prononcés, ils font plaisir. Les autres sont dans Mots du voyage.', [SRC.traduction, SRC.durable, SRC.forumVivre]),
      a('Garde les « chez nous, en France » pour toi', 'Comparer sans cesse ou expliquer comment mieux faire est très mal vu. Pose plutôt des questions.', [SRC.mentalite, SRC.loveTrotteurs]),
      a('« C’est quoi ton Vini ? »', 'On te demande ton numéro de portable. Vini est le nom de l’opérateur local.', [SRC.anecdotes]),
      a('Māhū et raerae', 'Des personnes nées garçons qui vivent au féminin font partie de la vie de tous les jours. Les deux mots n’ont pas le même sens : laisse chacune se présenter comme elle l’entend.', [SRC.mentalite, SRC.overblog]),
    ],
  },
  {
    id: 'invites', titre: 'Quand on vous invite',
    astuces: [
      a('Laisse tes chaussures à la porte', 'C’est la règle dans toutes les maisons. Un tas de tongs devant l’entrée te le rappellera. Un bungalow loué aux touristes n’est pas concerné.', [SRC.codes, SRC.lonely]),
      a('Arrive avec quelque chose, sans parler d’argent', 'Des boissons, un dessert ou des fruits. Proposer de payer ta part, ou rembourser un cadeau, peut vexer.', [SRC.codes, SRC.mentalite]),
      a('Attends la prière', 'Dans beaucoup de familles, on bénit le repas avant de commencer. Regarde si les autres ont commencé avant de prendre ta fourchette.', [SRC.lonely]),
      a('Goûte à tout, et reste', 'Un repas de famille dure l’après-midi. Filer juste après le dessert se remarque.', [SRC.codes]),
      a('Avec les doigts, c’est permis', 'Le repas traditionnel, le māʻa tahiti, se mange volontiers à la main.', [SRC.codes]),
      a('Accepte le cadeau', 'Refuser est gênant. Dis merci, et rends la pareille un autre jour plutôt que tout de suite.', [SRC.codes, SRC.mentalite]),
      a('Ne jette jamais un collier devant la personne qui l’a offert', 'Fleurs à l’arrivée, coquillages au départ, pour que tu reviennes. Une fois fané, le collier de fleurs se rend à la nature, au pied d’un arbre par exemple.', [SRC.codes, SRC.tiare, SRC.habitudes]),
      a('La fleur à l’oreille', 'À gauche, le cœur est pris. À droite, il est libre. Beaucoup la mettent là où elle tient le mieux, donc n’en tire pas de conclusion.', [SRC.codes, SRC.tiare]),
      a('Demande avant de toucher ou de photographier', 'Un tatouage raconte souvent une histoire intime : on l’admire sans le toucher. Pour une photo de quelqu’un, on demande d’abord.', [SRC.codes]),
      a('Un enfant faʻaʻamu', 'Il est confié à une autre famille, souvent proche, en gardant le lien avec ses parents. C’est courant et ça ne se commente pas.', [SRC.mentalite]),
      a('Un petit cadeau de France', 'Pour vos hôtes, une spécialité de votre région, un tee-shirt ou des stylos rigolos pour les enfants. Évite ce qui est interdit à l’arrivée : tout produit animal ou végétal se déclare.', [SRC.cadeaux, SRC.biosecurite]),
      a('Pas de coup de fil après 19 h', 'On se lève et on se couche tôt.', [SRC.lonely, SRC.journees]),
    ],
  },
  {
    id: 'nonos', titre: 'Nonos et autres bêtes',
    astuces: [
      a('Le nono n’est pas un moustique', 'C’est une mouche minuscule, qu’on voit à peine. Elle ne transmet pas de maladie en Polynésie, mais ses piqûres démangent plusieurs jours, et certaines personnes réagissent fort.', [SRC.nonos, SRC.lonelySecurite]),
      a('Sur les plages, méfie-toi du crépuscule', 'Le nono du bord de mer pique surtout à la tombée du jour et la nuit. Il vit dans la Société et sur beaucoup d’atolls. Demande à ta pension quelles plages éviter.', [SRC.nonosPlage, SRC.faune]),
      a('Aux Marquises, c’est en plein jour', 'À Nuku Hiva, le nono des vallées pique toute la journée, avec un pic vers midi, surtout près des rivières. Beaucoup de plages de l’archipel en ont aussi. Prévois un pantalon léger pour marcher.', [SRC.nonosMarquises, SRC.lonely], 'Marquises'),
      a('Contre les nonos : tissu, vent et huile', 'Des manches longues, un pantalon et un coin venté sont les plus sûrs. Le monoï ou l’huile de tamanu les englue. Aucun remède ne marche à tous les coups.', [SRC.lonelySecurite, SRC.nonosForum, SRC.nonos]),
      a('Piqué ? Ne gratte pas', 'C’est en grattant que la piqûre s’infecte. Prévois une crème contre les démangeaisons, choisie avec ton pharmacien avant le départ.', [SRC.nonosForum, SRC.lonelySecurite]),
      a('Jamais la serviette sous un cocotier', 'Les noix tombent sans prévenir et peuvent tuer. Regarde aussi au-dessus du hamac.', [SRC.lonelySecurite, SRC.habitudes]),
      a('Les coqs chantent à 3 h du matin', 'Et à toute heure de la nuit, sous la fenêtre. Glisse des bouchons d’oreilles dans la valise.', [SRC.lonelySecurite, SRC.faune]),
      a('Un chien te menace ? Fais semblant de ramasser une pierre', 'Beaucoup de chiens errent, parfois en meute la nuit. Le geste suffit presque toujours à les éloigner. Ne les nourris pas.', [SRC.lonelySecurite, SRC.vents, SRC.faune]),
      a('La petite fourmi de feu', 'Longue de 1,5 mm, orangée et lente, elle est présente à Tahiti et à Moʻorea. Sa piqûre brûle. N’emporte ni plante ni terre d’un endroit douteux.', [SRC.fourmi]),
      a('On ne nourrit pas les requins', 'C’est interdit depuis 2017, avec de lourdes amendes. Refuse une sortie qui jette du poisson à l’eau : cela augmente le risque de morsure.', [SRC.requins]),
    ],
  },
  {
    id: 'table', titre: 'Manger et boire',
    astuces: [
      a('La bière fraîche ne se vend pas au magasin', 'L’alcool réfrigéré à emporter est interdit. Tiède, il se vend de 7 h à 20 h du lundi au samedi, et de 7 h à midi le dimanche et les jours fériés. Certains commerces arrêtent plus tôt : à vérifier sur place.', [SRC.alcool, SRC.manaventura]),
      a('Rends tes bouteilles', 'Les bouteilles de Hinano de 50 cl sont consignées. Demande au magasin s’il rembourse : tous ne le font pas.', [SRC.consigne]),
      a('Cherche les étiquettes rouges', 'Au supermarché, elles signalent les produits de première nécessité, dont le prix ou la marge est plafonné par le pays.', [SRC.prixRouges]),
      a('Méfie-toi des crevettes et crabes crus', 'Mal cuits, ils peuvent transmettre un parasite, une dizaine de cas par an dans le pays. Lave aussi très bien les salades.', [SRC.maladies]),
      a('Le poisson cru, même au petit-déjeuner', 'Au lait de coco et au citron, il se mange à toute heure.', [SRC.routardTable, SRC.habitudes]),
      a('Le fāfaru sent vraiment très fort', 'Du poisson mariné dans l’eau de mer. L’odeur surprend tout le monde, le goût a ses fidèles.', [SRC.habitudes]),
      a('Aux roulottes, on partage la table', 'Arrive tôt, fais le tour des cartes avant de choisir et débarrasse en partant. Prévois des espèces.', [SRC.roulottes]),
      a('Le marché de Papeete, c’est le dimanche à l’aube', 'Il commence vers 4 h et se vide en milieu de matinée. C’est le jour où les habitants y font leurs courses.', [SRC.dimanche, SRC.anecdotes], 'tahiti'),
      a('Sur un atoll, prends la demi-pension', 'Les restaurants y sont rares et souvent fermés le soir.', [SRC.pensions], 'Tuamotu'),
      a('À Tikehau, les courses se font le matin', 'Les petites épiceries du village ferment l’après-midi et le dimanche.', [SRC.tikehau], 'tikehau'),
    ],
  },
  {
    id: 'rythme', titre: 'Le rythme d’ici',
    astuces: [
      a('L’heure du rendez-vous est une fourchette', 'Entre amis, « 10 h » veut dire dans la matinée. Mais les avions, les bateaux et les guichets partent ou ferment à l’heure.', [SRC.mentalite]),
      a('Tout se passe le matin', 'On se lève avec le soleil. Beaucoup de commerces ferment vers 11 h 30 et rouvrent vers 13 h 30, et les bureaux arrêtent en milieu d’après-midi.', [SRC.journees, SRC.femmexpat, SRC.evaneos]),
      a('Aller à l’église, même sans être croyant', 'Pour les himene, les chants à plusieurs voix. Le culte peut durer plus d’une heure et demie. Tenue claire et couvrante, et pas de photos pendant l’office.', [SRC.codes, SRC.dimanche]),
      a('Le vendredi, on sort la chemise à fleurs', 'Au bureau aussi. Couronnes de fleurs et tongs ne choquent personne.', [SRC.edt, SRC.overblog]),
      a('La bringue du week-end', 'Ukulélé, bière et enceintes très fort, parfois jusqu’au dimanche matin. Les fins de soirée arrosées peuvent mal tourner : pars avant.', [SRC.journees, SRC.anecdotes, SRC.evaneos]),
      a('Les tupapaʻu', 'Ces esprits font éviter certains lieux la nuit. Même dit en souriant, on n’en rit pas.', [SRC.icila]),
      a('Si ton monoï a figé, il fait froid', 'Il durcit sous 20 °C environ. À 22 °C, tes voisins auront déjà sorti le pull.', [SRC.anecdotes]),
    ],
  },
  {
    id: 'bouger', titre: 'Se repérer et bouger',
    astuces: [
      a('Les adresses se comptent en PK', 'C’est le point kilométrique sur la route qui fait le tour de l’île. On précise ensuite avec un repère : après l’église, en face du magasin.', [SRC.anecdotes, SRC.plagesMoorea]),
      a('Une voiture s’arrête et met ses warnings', 'Le conducteur laisse passer un piéton et prévient ceux de derrière. Ne double pas.', [SRC.edt, SRC.overblog]),
      a('À Tahiti, plus de bus en fin d’après-midi', 'Ils s’arrêtent entre 16 h et 18 h, et il n’y en a pas le dimanche. Prévois ton retour.', [SRC.routardTransports, SRC.journees], 'tahiti'),
      a('Le stop marche bien', 'Pouce levé, les pick-up s’arrêtent facilement. Pratique quand on n’est pas pressé. De nuit ou seul, évite.', [SRC.routardTransports]),
      a('Vélo sans frein ? Pédale en arrière', 'Beaucoup de vélos de location freinent par les pédales. Essaie avant la première descente.', [SRC.overblog]),
      a('Rien dans la voiture, même cachée', 'Les vols visent surtout les parkings de plage et d’aéroport, à Tahiti, Moʻorea et Bora Bora.', [SRC.lonelySecurite, SRC.plagesMoorea, SRC.lettreB]),
      a('Le distributeur peut être vide', 'Toutes les petites îles n’en ont pas, et celui du village n’est pas toujours rempli. Retire avant de prendre l’avion.', [SRC.vents, SRC.pensions]),
      a('Des fruits frais pour les Tuamotu', 'Rien ne pousse facilement sur le corail, donc ils font très plaisir. Certains fruits demandent une autorisation gratuite pour changer d’île : à vérifier avant le vol.', [SRC.nukuHiva, SRC.entreIles], 'Tuamotu'),
    ],
  },
  {
    id: 'lieux', titre: 'Plages, terres et souvenirs',
    astuces: [
      a('Le rivage est public, le chemin pas toujours', 'Si l’accès traverse un terrain, demande au propriétaire. Un bonjour suffit presque toujours. L’accès aux plages est un sujet sensible ici.', [SRC.codes, SRC.vert, SRC.plagesMoorea]),
      a('Un arbre sans clôture a un propriétaire', 'Mangue, citron ou coco : on demande avant de cueillir. On t’en offrira sans doute plus que prévu.', [SRC.codes, SRC.nukuHiva]),
      a('Tapu ou rāhui : demi-tour', 'Un panneau ou des bouées jaunes signalent un lieu interdit ou une zone au repos. On ne demande pas de justification.', [SRC.codes]),
      a('Boire un verre à l’hôtel pour sa plage', 'Beaucoup de grands hôtels ouvrent leur bar aux visiteurs. À Moʻorea, une consommation donne en général accès au ponton.', [SRC.plagesMoorea, SRC.overblog]),
      a('Un tatouage ? En fin de voyage', 'Ensuite, ni soleil ni baignade pendant deux à trois semaines. Les bons tatoueurs prennent rendez-vous à l’avance, avec un devis écrit.', [SRC.tatouage]),
      a('Laisse les fleurs avant l’avion du retour', 'Pour entrer en France, elles demandent un certificat. Le collier de coquillages, lui, peut voyager s’il ne contient pas d’espèce protégée.', [SRC.tiare, SRC.especes]),
    ],
  },
];
