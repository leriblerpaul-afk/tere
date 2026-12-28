import type { Source, Task, Theme } from '@/data/tables';

import { SRC } from './sources';

/** Ce que les listes savent du voyage pour s'adapter. */
export interface Contexte {
  plongee: boolean;
  rando: boolean;
  bateau: boolean;
  avionIles: boolean;
  /** Le séjour touche la saison d'observation des baleines (20 juillet au 20 novembre). */
  baleines: boolean;
  tuamotu: boolean;
}

export interface TacheType {
  ref: string;
  list: Task['list'];
  theme: Theme;
  title: string;
  notes?: string;
  days_before?: number;
  url?: string;
  sources?: Source[];
  /** Une ligne par personne au lieu d'une ligne commune. */
  perso?: boolean;
  si?: (c: Contexte) => boolean;
}

export const ESTA_OFFICIEL = 'https://esta.cbp.dhs.gov';

const avant = (ref: string, theme: Theme, days_before: number, title: string, notes?: string, sources?: Source[], plus: Partial<TacheType> = {}): TacheType => ({ ref: `tere-${ref}`, list: 'avant', theme, days_before, title, notes, sources, ...plus });
const liste = (list: Task['list']) => (ref: string, theme: Theme, title: string, notes?: string, sources?: Source[], plus: Partial<TacheType> = {}): TacheType => ({ ref: `tere-${ref}`, list, theme, title, notes, sources, ...plus });
const valise = liste('valise');
const depart = liste('depart');
const retour = liste('retour');

/** Contenu de départ, relu avec ses sources. Modifiable et supprimable dans l'app. */
export const TACHES: TacheType[] = [
  // Papiers
  avant('passeports', 'papiers', 300, 'Vérifier les deux passeports', 'Ils doivent être valables pendant tout le voyage. Un passeport d’urgence ne suffit pas pour l’ESTA : il faut alors un visa américain. Un renouvellement peut prendre des semaines.', [SRC.usa]),
  avant('esta', 'papiers', 60, 'Demander un ESTA chacun', 'Obligatoire si l’avion fait escale aux États-Unis, même sans sortir de l’aéroport. Il coûte 40,62 dollars depuis le 16 octobre 2026 et reste valable 2 ans, ou jusqu’à la fin du passeport. La réponse arrive en général sous 72 h, mais mieux vaut s’y prendre des semaines avant. Passe seulement par le site officiel, les autres ajoutent des frais.\n\nLa déclaration des réseaux sociaux était facultative en mars 2026, et un projet voulait la rendre obligatoire : à vérifier au moment de la demande.', [SRC.usa, SRC.estaPrix, SRC.estaTransit, SRC.estaReseaux], { url: ESTA_OFFICIEL }),
  avant('permis', 'papiers', 30, 'Sortir le permis de conduire', 'Utile pour louer une voiture ou un scooter. Demande au loueur ce qu’il exige : durée du permis et âge minimum sont à vérifier.', [SRC.permis]),
  avant('copies', 'papiers', 14, 'Ranger les billets et contrats dans Tere', 'Dans Documents, ils restent lisibles sans réseau. Pour une pièce d’identité, garde-la seulement sur ton téléphone.'),
  avant('biosecurite', 'papiers', 5, 'Trier ce qui est interdit à l’arrivée', 'Tout produit animal ou végétal se déclare au comptoir de biosécurité. Le miel est interdit, et charcuterie, volaille et fruits de mer sont très surveillés. Ce qui n’est pas en règle est détruit ou renvoyé, avec une amende possible.', [SRC.biosecurite]),

  // Vols et réservations
  avant('vols', 'reservations', 300, 'Réserver les vols vers Tahiti', 'Ajoute-les dans l’itinéraire avec les heures imprimées sur le billet, en heure locale.'),
  avant('vols-iles', 'reservations', 240, 'Choisir les vols entre les îles', 'Règles du pass Air Tahiti : 28 jours au plus, chaque île une seule fois, îles de la Société avant les Tuamotu, Moʻorea en premier ou en dernier. Une fois émis, il ne se modifie pas et ne se rembourse pas.', [SRC.pass]),
  avant('hebergements', 'reservations', 210, 'Réserver les hébergements', 'Les petites îles ont peu de chambres. Elles se remplissent plus vite pendant les vacances scolaires locales, qui ne suivent pas celles de métropole.', [SRC.ecole]),
  avant('baleines', 'reservations', 120, 'Réserver une sortie baleines', 'Vous y serez pendant la saison, du 20 juillet au 20 novembre. Demande à l’opérateur son autorisation officielle. L’observation se fait de 7 h 30 à 17 h 30, avec 7 personnes au plus à l’eau par bateau, guide compris, et jamais dans un lagon, une baie ou une passe.', [SRC.baleines], { si: (c) => c.baleines }),
  avant('ferry', 'reservations', 90, 'Réserver les traversées en ferry', 'La réservation est obligatoire sur l’Apetahi Express.', [SRC.apetahi], { si: (c) => c.bateau }),
  avant('plongee', 'reservations', 60, 'Préparer les plongées', 'Un questionnaire de santé est demandé. Une seule réponse « oui » impose un certificat médical : le remplir tôt laisse le temps de voir un médecin.', [SRC.plongeeQuestionnaire], { si: (c) => c.plongee }),
  avant('voiture', 'reservations', 60, 'Réserver voiture ou scooter', 'Sur les petites îles, le choix est limité. Le vélo suffit parfois.'),
  avant('aeroport', 'reservations', 14, 'Organiser le trajet vers l’aéroport'),
  avant('enregistrement', 'reservations', 2, 'S’enregistrer en ligne', 'L’heure d’ouverture dépend de la compagnie.'),

  // Santé
  avant('medecin', 'sante', 60, 'Parler du voyage à un médecin ou un pharmacien', 'L’Institut Pasteur recommande l’hépatite A pour tous, 15 jours avant le départ. Typhoïde et hépatite B selon le séjour. Il n’y a pas de paludisme. Seul un professionnel peut dire ce qui convient à chacun.', [SRC.pasteur]),
  avant('formulaire', 'sante', 30, 'Demander le formulaire 980-04 à l’Assurance maladie', 'Il permet à la caisse polynésienne (CPS) de prendre en charge les soins immédiatement nécessaires pendant le séjour. Un par assuré, à demander à sa caisse avant de partir. Les soins prévus à l’avance ne sont pas couverts.', [SRC.cleiss]),
  avant('ordonnances', 'sante', 14, 'Renouveler les traitements et les ordonnances', 'Prévois tout le séjour, avec l’ordonnance, dans le bagage cabine.'),
  avant('pharmacie', 'sante', 10, 'Préparer la trousse de pharmacie', 'Répulsif pour la peau, crème solaire, désinfectant et pansements. Une coupure de corail se désinfecte tout de suite.', [SRC.santePf]),

  // Argent
  avant('frais', 'argent', 45, 'Vérifier les frais de carte hors zone euro', 'Le franc pacifique n’est pas l’euro : ta banque peut prendre une commission sur chaque paiement et chaque retrait. Regarde sa grille ou une option temporaire. Les banques sur place peuvent ajouter les leurs.', [SRC.frais]),
  avant('plafonds', 'argent', 14, 'Relever les plafonds de carte', 'Paiement et retrait. Pense aux cautions de voiture et d’hôtel.', [SRC.frais]),
  avant('especes', 'argent', 3, 'Prévoir des espèces pour les petites îles', 'Garde toujours une réserve de francs pacifiques : la carte n’est pas acceptée partout, et les distributeurs sont rares dans les atolls. Retire à Tahiti avant de partir vers les îles.', [SRC.lonely]),

  // Téléphone
  avant('forfait', 'telephone', 14, 'Choisir entre forfait et eSIM', 'L’itinérance européenne ne s’applique pas en Polynésie. Vérifie ton forfait, sinon coupe les données à l’arrivée et prends une eSIM. Vini a la couverture la plus étendue.', [SRC.esim]),
  avant('hors-ligne', 'telephone', 3, 'Télécharger les cartes hors ligne', 'Dans Google Maps, une zone par île.'),
  avant('tere', 'telephone', 2, 'Ouvrir Tere sur les deux téléphones', 'Avec du réseau, pour que tout soit rangé dedans. Ensuite, le voyage se lit même sans connexion.'),

  // Assurance
  avant('carte-assurance', 'assurance', 300, 'Payer les vols avec la carte qui assure', 'En général, les assurances d’une carte ne jouent que si le voyage est payé avec elle. Les garanties changent selon la banque : lis la notice de ta carte.', [SRC.cartes]),
  avant('rapatriement', 'assurance', 90, 'Vérifier rapatriement et frais médicaux', 'Regarde la durée couverte, le plafond des frais médicaux, la plongée, et si la Polynésie est traitée comme l’étranger. Sinon, compare une assurance voyage. Note le numéro d’assistance dans Tere.', [SRC.cartes]),

  // Maison
  avant('relais', 'maison', 30, 'Trouver un relais pour la maison', 'Plantes, animaux, courrier, clés.'),
  avant('frigo', 'maison', 3, 'Vider le frigo et lancer les dernières lessives'),

  // Valises communes
  valise('v-pharmacie', 'valise', 'Trousse de pharmacie', 'Répulsif, désinfectant, pansements, antidouleur habituel.', [SRC.santePf]),
  valise('v-solaire', 'valise', 'Crème solaire', 'L’Anses signale un risque pour les coraux avec l’octocrylène, la benzophénone-3, l’octinoxate, l’enzacamène et le salicylate de 2-éthylhexyle. « Respecte les océans » sur l’étiquette ne garantit rien : le mieux reste un vêtement couvrant.', [SRC.corail]),
  valise('v-etanche', 'valise', 'Sac étanche', 'Pour les trajets en bateau.'),
  valise('v-batterie', 'valise', 'Batterie externe', 'En cabine, jamais en soute.', [SRC.batteries]),
  valise('v-multiprise', 'valise', 'Une multiprise', 'Les prises sont les mêmes qu’en France, pas besoin d’adaptateur.', [SRC.prises]),
  valise('v-lampe', 'valise', 'Lampe de poche', 'Il fait nuit vers 18 h.'),

  // Valise de chacun
  valise('v-papiers', 'valise', 'Passeport et permis', 'En cabine.', undefined, { perso: true }),
  valise('v-traitement', 'valise', 'Traitements et ordonnance', 'En cabine.', undefined, { perso: true }),
  valise('v-maillots', 'valise', 'Deux maillots de bain', undefined, undefined, { perso: true }),
  valise('v-lycra', 'valise', 'Haut anti-UV', 'La protection la plus sûre, pour la peau comme pour le corail.', undefined, { perso: true }),
  valise('v-legers', 'valise', 'Vêtements légers en coton', undefined, [SRC.etahiti], { perso: true }),
  valise('v-coupevent', 'valise', 'Coupe-vent et petite laine', 'Pour les averses, le bateau et les soirées fraîches de juillet et août.', [SRC.etahiti], { perso: true }),
  valise('v-couvrante', 'valise', 'Une tenue couvrante', 'Au village et à l’église, on reste habillé.', [SRC.fakarava], { perso: true }),
  valise('v-eau', 'valise', 'Chaussures d’eau', 'Corail et poissons-pierres ne se voient pas toujours.', [SRC.santePf], { perso: true }),
  valise('v-soleil', 'valise', 'Lunettes et chapeau', undefined, [SRC.santePf], { perso: true }),
  valise('v-masque', 'valise', 'Masque et tuba', undefined, undefined, { perso: true }),
  valise('v-gourde', 'valise', 'Gourde', undefined, undefined, { perso: true }),
  valise('v-chargeur', 'valise', 'Chargeur de téléphone', undefined, undefined, { perso: true }),
  valise('v-baskets', 'valise', 'Baskets qui accrochent', 'Il y a une randonnée au programme.', undefined, { perso: true, si: (c) => c.rando }),
  valise('v-carnet', 'valise', 'Carte et carnet de plongée', 'Une carte de plongeur donne aussi 5 kg de plus en soute chez Air Tahiti vers certaines îles, pour le matériel.', [SRC.airTahitiSoute], { perso: true, si: (c) => c.plongee }),

  // Juste avant
  depart('d-heure', 'reservations', 'Revérifier l’heure et le terminal du vol'),
  depart('d-papiers', 'papiers', 'Passeports, ESTA et cartes bancaires en main'),
  depart('d-cabine', 'valise', 'Batteries externes et traitements en cabine', undefined, [SRC.batteries]),
  depart('d-peser', 'valise', 'Peser les valises'),
  depart('d-maison', 'maison', 'Eau, gaz, fenêtres, poubelles'),
  depart('d-cles', 'maison', 'Clés confiées'),

  // Avant de rentrer
  retour('r-plongee', 'sante', 'Dernière plongée assez tôt avant le vol', 'DAN conseille au moins 12 h après une plongée simple, 18 h après plusieurs jours de plongée, et nettement plus avec des paliers. Ton club peut demander davantage.', [SRC.plongeeAvion], { si: (c) => c.plongee }),
  retour('r-extras', 'argent', 'Régler les extras et la taxe de séjour', undefined, [SRC.taxe]),
  retour('r-perles', 'papiers', 'Garder les factures des perles', 'Au retour en métropole, la franchise est de 430 € par personne en avion. Au-delà, on déclare et on paie des taxes.', [SRC.perles, SRC.franchises]),
  retour('r-coquillages', 'papiers', 'Laisser les coquillages et le corail', 'Triton, casque, moule géante, burgau, corail noir et tortue sont interdits à l’exportation.', [SRC.especes]),
  retour('r-heure', 'reservations', 'Revérifier l’heure du vol de retour'),
  retour('r-xpf', 'argent', 'Dépenser les derniers francs pacifiques'),
  retour('r-chambre', 'valise', 'Faire le tour de la chambre', 'Prises, douche, coffre, séchoir.'),
];
