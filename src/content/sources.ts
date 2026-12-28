import type { Source } from '@/data/tables';

const s = (titre: string, url: string): Source => ({ titre, url });

/** Pages réellement consultées. Chaque fait de l'app renvoie à l'une d'elles. */
export const SRC = {
  usa: s('Service-public, voyager aux États-Unis', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F14079'),
  estaPrix: s('VisasNews, prix de l’ESTA', 'https://visasnews.com/etats-unis-le-prix-de-lesta-augmente-a-partir-du-16-octobre-2026/'),
  estaTransit: s('TourMaG, guide de l’ESTA', 'https://www.tourmag.com/Comment-obtenir-votre-ESTA-en-2026-Le-guide-complet-suite-aux-dernieres-annonces_a130391.html'),
  estaReseaux: s('Ulysse, ESTA et réseaux sociaux (mars 2026)', 'https://ulysse.com/news/esta-durci-usa-prix-reseaux-sociaux-2026'),
  permis: s('Direction des transports terrestres', 'https://www.service-public.pf/dtt/faq/'),
  biosecurite: s('Biosécurité, j’arrive en Polynésie', 'https://www.service-public.pf/biosecurite/accueil/particuliers/apporter-ou-faire-venir-en-pf-particulier/jarrive-en-polynesie-francaise/'),
  pass: s('Air Tahiti, pass inter-îles', 'https://www.airtahiti.com/en/airpass-fares'),
  airTahitiSoute: s('Air Tahiti, bagages en soute', 'https://www.airtahiti.com/en/bagages-soute'),
  airTahitiCabine: s('Air Tahiti, bagages en cabine', 'https://www.airtahiti.com/en/bagages-cabine'),
  airMoanaSoute: s('Air Moana, bagages en soute', 'https://en.airmoana.com/en/plan-my-trip/baggage/checked-baggage'),
  airMoanaCabine: s('Air Moana, bagages en cabine', 'https://en.airmoana.com/en/plan-my-trip/baggage/cabin-baggage'),
  atn: s('Air Tahiti Nui, bagages', 'https://au.airtahitinui.com/baggage-allowances'),
  ferry: s('Tuatea Ferries, conditions de transport', 'https://tuateaferries.com/en/general-terms-and-conditions-of-sale-and-transportation'),
  apetahi: s('My Little Polynesia, Apetahi Express', 'https://www.mylittlepolynesia.com/en/apetahi-express-pass/'),
  baleines: s('Direction de l’environnement, mammifères marins', 'https://www.service-public.pf/diren/wp-content/uploads/sites/17/2025/05/MMM_2025.pdf'),
  plongeeQuestionnaire: s('Jeunesse et sports, questionnaire de plongée', 'https://www.service-public.pf/djs/wp-content/uploads/sites/33/2018/10/QUES.2018.COND-PL.v1.pdf'),
  plongeeAvion: s('DAN, prendre l’avion après la plongée (en anglais)', 'https://dan.org/health-medicine/health-resource/health-safety-guidelines/guidelines-for-flying-after-diving/'),
  pasteur: s('Institut Pasteur, Polynésie française', 'https://www.pasteur.fr/fr/centre-medical/preparer-son-voyage/polynesie-francaise'),
  cleiss: s('Cleiss, vacances en Polynésie', 'https://www.cleiss.fr/particuliers/partir/vacances/polynesie_francaise.html'),
  santePf: s('Direction de la santé, conseils aux voyageurs', 'https://www.service-public.pf/dsp/conseils-voyageurs/'),
  bulletin: s('Bulletin sanitaire de Polynésie, novembre 2026', 'https://www.service-public.pf/arass/wp-content/uploads/sites/46/2026/11/BSS39-S44-2026-1.pdf'),
  cartes: s('La finance pour tous, assurances des cartes', 'https://www.lafinancepourtous.com/IMG/pdf/assurances_cartes_bancaires.pdf'),
  frais: s('Caisse d’Épargne, frais hors zone euro (exemple)', 'https://www.caisse-epargne.fr/comptes-cartes/frais-etranger-carte-bancaire/'),
  esim: s('MyBestSim, eSIM en Polynésie', 'https://mybestsim.com/fr/comparaison-meilleure-carte-esim-polynesie-francaise'),
  batteries: s('Ministère des Transports, objets réglementés en avion', 'https://www.ecologie.gouv.fr/politiques-publiques/articles-reglementes-interdits-avion-helicoptere'),
  franchises: s('Douane, franchises au retour', 'https://www.douane.gouv.fr/fiche/franchises-douanieres-et-fiscales-en-valeur-et-en-quantites'),
  franchisesPf: s('Douane de Polynésie, franchises à l’arrivée', 'https://www.service-public.pf/douane/particuliers/je-voyage/les-franchises/'),
  especesArgent: s('Douane, vous voyagez en Polynésie', 'https://www.douane.gouv.fr/fiche/vous-voyagez-en-polynesie-francaise'),
  perles: s('Douane de Polynésie, les perles', 'https://www.service-public.pf/douane/reglementations/reglementations-particulieres-et-prohibitions/les-perles/'),
  especes: s('Direction de l’environnement, espèces protégées', 'https://www.service-public.pf/diren/wp-content/uploads/sites/17/2019/06/espèces-protégées-et-réglementées-artisanat.pdf'),
  taxe: s('Direction des impôts, taxe de séjour', 'https://www.service-public.pf/dicp/2026/05/13/communes-reforme-de-la-taxe-de-sejour/'),
  marae: s('Direction de la culture, respecter le marae', 'https://www.service-public.pf/dcp/nos-sites-culturels-2/'),
  drone: s('My Little Polynesia, drones', 'https://www.mylittlepolynesia.com/reglementation-drone-polynesie-francaise/'),
  aviation: s('Aviation civile de Polynésie', 'https://www.service-public.pf/dac/faq/'),
  prises: s('World Standards, prises et tension', 'https://www.worldstandards.eu/electricity/plug-voltage-by-country/french-polynesia/'),
  tourisme: s('Tahiti Tourisme, questions fréquentes', 'https://tahititourisme.com/en-us/travel-planner/tahiti-faqs/'),
  lonely: s('Lonely Planet, premier voyage', 'https://www.lonelyplanet.fr/article/premier-voyage-en-polynesie-nos-conseils'),
  etahiti: s('E-Tahiti Travel, informations pratiques', 'https://etahititravel.com/nz/tahiti-practical-information/'),
  fakarava: s('Service du tourisme, Fakarava', 'https://www.service-public.pf/sdt/wp-content/uploads/sites/40/2026/01/Brief-Fakarava-FR-2025.pdf'),
  corail: s('Anses, filtres UV et coraux', 'https://www.anses.fr/fr/content/filtres-uv-metaux-pesticides-les-recifs-coralliens-au-defi-de-la-pollution-chimique'),
  urgences: s('Tahiti Tourisme et État, consignes de sécurité', 'https://tahititourisme.pf/app/uploads/tahiti/2025/02/Maquette-PIMS-Francais-1.pdf'),
  climat: s('Climates to Travel, normales 1991-2020', 'https://climatestotravel.com/climate/french-polynesia'),
  ecole: s('Calendrier scolaire polynésien 2026-2029', 'https://vacances-scolaires.com/actualites/2026/03/21/calendrier-scolaire-triennal-2026-2029-devoile-en-polynesie-francaise-rentree-2027-fixee-au-23-aout/'),
} satisfies Record<string, Source>;

/** Date de la dernière vérification de toutes les pages ci-dessus. */
export const VERIFIE_LE = '2026-12-28';
