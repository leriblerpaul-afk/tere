# Décisions

Ce qui n'était pas précisé dans la demande, et pourquoi c'est ainsi.

## Vie privée

- **Le dépôt est public, par choix.** Aucune donnée réelle du voyage n'y figure : ni dates, ni vols, ni réservations. Les dates se saisissent au premier lancement, dans l'app. Les tests et captures utilisent Alice, Bob et mai 2028.
- **« Garder uniquement sur ce téléphone »** : ces documents sont dans une table locale (`private_files`) qui n'a aucun chemin vers le serveur.

## Voyage et dates

- **Un seul voyage par espace.** Son identifiant est calculé depuis l'espace : les deux téléphones créent la même ligne, sans doublon.
- **Quatre dates** : départ de la maison, arrivée à Tahiti, départ de Tahiti, retour à la maison. Partir et arriver ne tombent pas forcément le même jour. Les échéances partent du départ de la maison.
- **Heures locales en texte** (`2028-05-04T08:15`) avec le fuseau IANA à côté. Les décalages viennent d'une petite table testée, jamais du réglage du téléphone.

## Données et synchro

- **Pas de clé étrangère entre tables `tere_*`.** La file d'envoi regroupe les modifications ; une étape peut arriver après ses éléments. Une clé étrangère les ferait refuser pour de bon.
- **Parts dans la ligne de la dépense** (JSON) au lieu d'une table `tere_shares`. L'autre téléphone reçoit tout ou rien, et le serveur refuse une répartition dont le total est faux.
- **Dernière écriture gagnante, ligne par ligne**, à l'heure du serveur. Une modification locale pas encore envoyée n'est jamais écrasée.
- **Rien n'est jeté en silence** : une modification refusée par le serveur est gardée et peut être renvoyée depuis Réglages.
- **Hors ligne longtemps** : sans réseau, la session expire au bout d'une heure. Tere garde le compte en mémoire et n'efface ses données que sur une déconnexion demandée.
- **Pas de synchro en arrière-plan** : elle se fait à l'ouverture, au retour du réseau et en direct. Cela évite une dépendance native et de la batterie.
- **Le thème reste propre à chaque téléphone** : la colonne `profiles.theme` appartient à Tandem.

## Argent

- **Entiers partout** : centimes d'euro et de dollar, francs pacifiques entiers. Parité fixe 1 000 XPF = 8,38 €.
- **Aucun taux USD par défaut** : il varie, donc il se saisit. Tere ne l'invente pas.
- **Le taux du jour de la saisie reste dans la dépense.** Changer le taux plus tard ne réécrit pas les comptes passés.
- **Prévu, engagé et payé s'emboîtent** : le prévu contient l'engagé, qui contient le payé. Une dépense liée à un élément remplace son prix, elle ne s'ajoute pas.
- **Un remboursement est une ligne de l'historique**, modifiable et supprimable. L'équilibre se recalcule toujours depuis toutes les lignes, rien n'est « soldé » en cachette.

## Préparatifs et contenu

- **Le contenu de départ n'est écrit en base qu'au premier changement.** Il évolue donc avec l'app, et deux téléphones hors ligne ne créent jamais de doublon (identifiants calculés). Une tâche supprimée ne revient pas.
- **Une source ou « à vérifier »** : chaque fait renvoie à une page réellement lue, avec sa date (`src/content/sources.ts`). Un conseil sans source le dit.
- **Air Moana : 23 kg en soute**, sauf tarif Light, d'après le site de la compagnie. Le cahier des charges indiquait 15 kg, d'après un comparatif.
- **Réseaux sociaux et ESTA** : facultatifs à la dernière information trouvée (mars 2026). La fiche demande de revérifier.
- **Taxe de séjour** : aucun montant par commune publié trouvé pour 2027. L'app écrit « à vérifier ».
- **Rappels** : notifications locales sur Android. Sur iPhone, une web app ne peut pas programmer un rappel à l'avance : l'app le dit et propose un fichier d'agenda.

## Carte

- **Dessinée une fois, déplacée ensuite** : pendant un geste, l'image glisse et s'agrandit sans être redessinée. Elle redevient nette quand le geste se termine. C'est ce qui la garde fluide sur un Android moyen.
- **Les étapes trop proches s'écartent**, avec un trait vers leur vraie place. Les autres îles n'affichent leur nom que s'il y a la place de les toucher.
- **Un trajet sans transport saisi reste en pointillés légers** : l'app ne devine pas entre avion et bateau.
- **La pirogue ne part que si le trajet a changé** depuis la dernière ouverture. La baleine saute environ une fois sur huit.

## Explorer (carte détaillée)

- **Pas de Google Maps** : le propriétaire a choisi une carte sans Google. Google interdit de garder ses avis et ses photos, et demande une facturation. Un bouton ouvre la page Google Maps du lieu, rien n'en est repris.
- **Une île, un fichier** : `scripts/carte-detail.mjs` extrait chaque île des cartes Protomaps (rues, sentiers, bâtiments). Le tout est versionné dans `public/carte/`, moins de 6 Mo par île. Pour rafraîchir : lancer « Carte détaillée » dans GitHub Actions.
- **Lieux de plusieurs sources** : OpenStreetMap seul en oubliait trop. `scripts/lieux-recolte.mjs` y ajoute Overture Maps (surtout des pages publiques de Facebook, licence CDLA) et Wikidata ; `scripts/lieux.mjs` trie, enlève les doublons et ajoute `scripts/lieux-ajoutes.json`, relevé à la main avec sa source. Le résultat suit la licence d'OpenStreetMap (ODbL). Pour rafraîchir : « Lieux d'Explorer » dans GitHub Actions. Rien ne vient de Google.
- **Exhaustif, mais honnête** : une fiche peu sûre le dit. Une page posée au milieu de la commune, faute d'adresse, se trouve par la recherche mais n'est pas dessinée sur la carte. De loin, la carte cache commerces, services et lieux-dits.
- **Favoris Google Maps** : la personne exporte les siens avec Google Takeout, l'app lit le ZIP sur le téléphone. Les listes n'ont pas de position : l'app déduit une zone du lien, cherche le même nom dans Explorer, et sinon garde l'idée sans position.
- **Hors ligne** : une île ouverte une fois reste sur le téléphone, dans une réserve séparée de celle du service worker, pour survivre aux mises à jour. « Prêt pour le départ » ramène toutes les îles du voyage.
- **MapLibre est servi depuis `public/maplibre/`** (version de `package.json`, à recopier si elle change) et chargé à la première ouverture. Les noms sont dessinés avec nos polices : aucun serveur de polices.
- **Photos** : aucune dans la fiche d'un lieu. Celles de Commons ne montraient pas le vrai endroit (retour du 28 décembre) ; le bouton « Avis et photos Google » ouvre les vraies.
- **Horaires** : traduits d'OpenStreetMap et marqués « à vérifier ». Une notation inconnue est cachée.
- **Pas de vue aérienne** : l'IGN ne sert pas la Polynésie dans son service libre (essayé en décembre 2026 sur huit lieux).
- **Android natif** : pas de carte détaillée, l'écran renvoie vers la version web.

## Documents, météo, souvenirs, mots

- **Une pièce d'identité n'est jamais envoyée par défaut.** L'app la reconnaît à son nom ou au classeur où on la range. Le choix reste modifiable avant l'enregistrement.
- **Météo** : seul le centre de l'île est envoyé à Open-Meteo, jamais votre adresse. Au-delà de 16 jours, l'app montre des moyennes 1991-2020, avec leur station, et dit que ce n'est pas une prévision. Aucun relevé trouvé pour les Gambier : rien n'est affiché.
- **Photos libres** : sans licence connue, une image n'est pas proposée. L'auteur et la licence s'affichent sur la photo.
- **Souvenirs** : une page par personne et par jour, pour écrire en même temps sans s'écraser. Vos propres photos passent devant celles trouvées sur Commons.
- **Mots du voyage** : repris sans changement du dépôt reo-tahiti. Une phrase adaptée de sa source le dit. Le mot du jour ne vient que des phrases de source officielle.

## Animations et essais

- **Ouverture** : moins d'une seconde, une fois par lancement, et l'écran dessous répond déjà.
- **Tirer pour actualiser** : Safari ne propose pas ce geste dans une app installée, il est donc suivi à la main sur le web. Android garde le sien, avec la même vague.
- **Essai Android** : quand une dépendance native change, GitHub construit un APK jetable et l'ouvre dans un émulateur. Il ne contient aucun secret et n'est pas publié.
- **Fusion** : une pull request par lot pour relire, mais une seule à fusionner (la 8), pour éviter à un débutant de changer les bases une par une.

## Apparence

- **Bricolage Grotesque** (titres) et **Alegreya Sans** (textes), licence OFL, embarquées. La ʻeta (U+02BB) manquait à la première : elle a été dessinée (`scripts/polices.py`). Les polices modifiées portent un autre nom, comme la licence le demande.
- **Accent hibiscus légèrement assombri** (`#C92A36`) pour tenir le contraste AA.

## Web app iPhone

- **Tous les fichiers sont mis en réserve au premier passage**, même les écrans jamais ouverts (`scripts/precache.mjs`).
- **Une nouvelle version s'installe à la fermeture complète de l'app**, pour ne jamais casser une page ouverte.

## Retours du 28 décembre

- **Qui paie** : noté dans `details.payeur` et `details.pour` de l'élément. L'équilibre se calcule à partir du prix, sans créer de ligne dans `tere_expenses` : rien à synchroniser en double, et changer le prix ou le payeur corrige les comptes. Une dépense saisie à la main pour le même élément est déduite.
- **Ce qui reste à payer compte aussi** dans l'équilibre, et c'est écrit dessous.
- **Tandem** : Tere écrit ses échéances dans la table `events` de Tandem, seulement des lignes à lui (`batch_id = TAHITI_LOT`, identifiants calculés). Il n'y lit et n'y modifie rien d'autre. Une lecture et au plus une écriture, uniquement quand une échéance change. Les rappels passent par la fonction que Tandem fait déjà tourner.
- **Retiré à la main dans Tandem** : l'échéance ne revient pas, sauf si sa date change.
- **Écran noir sur iPhone** : une base du navigateur muette (défaut connu de Safari) laissait l'écran vide pour toujours. Chaque attente du démarrage a maintenant une limite, et un message avec « Relancer » s'affiche après 12 secondes.

## Catégories des tâches (29 décembre)

- **Dans `theme`, sans colonne en plus** : `vols`, `vols|🐠` (emoji de la tâche), `perso/preparer/💍/Lune de miel` (catégorie à vous). La base n'a pas à changer et la synchro non plus. Voir `src/domain/categories.ts`.
- **Une catégorie à vous vit avec ses tâches** : elle disparaît quand plus aucune ne l'utilise.

## Raconter la journée (29 décembre)

- **La journée du jour est en tête du fil** pendant le voyage (`MaJournee`), avec photo et album en un geste. Les journées déjà racontées défilent sous la carte de leur étape (`SouvenirsEtape`).

## Les proches (29 décembre)

- **Un lien secret, sans compte** : `/suivre/<jeton>`. Les proches n'ont accès à aucune table, seulement aux fonctions `tere_follow_*` de `tere.sql`, qui choisissent champ par champ ce qui sort. Adresses, téléphones, prix, réservations, notes, idées et documents n'en font pas partie (l'itinéraire prévu, si : voir « Les proches voient tout »). `supabase/tests/rls-tere.sql` et le parcours « les proches » le vérifient.
- **Chaque journée se montre à la main** (`tere_published`). Rien n'est publié d'office.
- **Photos** : elles restent dans le stockage privé. Les proches les reçoivent par adresses signées, voir « Les proches voient tout ».
- **Une photo n'est téléchargée qu'une fois par téléphone**, quand elle approche de l'écran : c'est ce qui protège les 5 Go mensuels communs avec Tandem.
- **Installable comme une app à part** : manifeste `suivre.webmanifest` sur Android. Sur iPhone, pas de manifeste, sinon l'icône perdrait le lien. L'icône y a sa propre mémoire : l'adresse porte donc de quoi reconnaître la personne (`reconnaitre`).
- **Mettre en ligne** : relancer `tere.sql` d'abord. Sans la table `tere_published`, la synchro s'arrêterait.

## Envie, billet, livre, rêves et chiffres (29 décembre)

- **Avant le départ** : une île par semaine, celles du voyage à tour de rôle, avec un fait sourcé différent à chaque passage (`src/content/decouvertes.ts`). Une île sans source n'affiche pas de fait. Le paysage se rapproche sur 300 jours.
- **Billet** : affiché de 24 heures avant le départ jusqu'à l'arrivée. Les documents des trajets se téléchargent tout seuls dès l'ouverture de l'accueil.
- **Rêves sans colonne en plus** : une ligne de `tere_items` avec `details.reve`, séparée des autres dès la lecture (`TripProvider`). Elle garde ainsi ses photos et sa synchro.
- **Livre dessiné sur le téléphone** : chaque page est une image à 187 points par pouce, réunies dans un PDF écrit à la main (`src/lib/pdf.ts`). L'impression depuis une app installée n'est pas fiable sur iPhone, et une bibliothèque PDF aurait demandé d'embarquer les polices une seconde fois. En échange, le texte du PDF ne se sélectionne pas.
- **Photos du livre jamais recadrées**, et les photos libres de Wikimedia n'y entrent pas.
- **Chiffres** : seulement ce qui est noté dans l'app. L'argent ne figure ni sur l'image partagée, ni dans le livre.

## Le vocal du soir (29 décembre)

- **Un document audio rattaché à la journée** (`kind = 'document'`, `mime = audio/…`) : aucune table en plus, mais le bucket doit accepter l'audio, donc relancer `tere.sql`.
- **Une minute au plus**, environ 350 Ko. Trente soirs font à peu près 10 Mo.
- **Il suit sa journée** : les proches l'entendent si elle leur est montrée (changé le 31 décembre).

## Les astuces (30 décembre)

- **Un cinquième onglet**, « Astuces » : usages et pièges peu connus en France (`src/content/astuces.ts`). Ce qui est déjà dans Infos pratiques (pourboire, marae, dengue, ciguatera…) n'y est pas répété.
- **Chaque astuce cite au moins une page lue le 30 décembre 2026.** Les règles (alcool, prix rouges, fourmi de feu, transport entre îles) viennent des services du pays. Les usages viennent surtout d'habitants et de voyageurs, et l'écran le dit.
- **Nonos** : les guides mélangent deux espèces. Celui des plages pique au crépuscule et la nuit, celui des vallées de Nuku Hiva en plein jour. Les deux études sont citées.
- **Îles hors du voyage** : leurs astuces sont derrière un bouton, jamais supprimées.

## Les proches voient tout (31 décembre)

- **Itinéraire prévu** : demandé par le propriétaire. `tere_follow_feed` renvoie `program` : les îles avec leurs dates, et pour chaque élément daté et choisi son nom, son type et ses heures. Rien d'autre de la fiche. Un interrupteur (`tere_follow_links.programme`) le cache. `stages` garde son sens d'avant, pour les pages déjà installées.
- **Vocaux et photos libres** d'une journée montrée sortent aussi. L'auteur et la licence d'une photo libre restent affichés.
- **Photos et vocaux par adresses signées** : le vrai stockage répondait 400 à un visiteur sans compte. La règle qui devait l'y autoriser est retirée. Les téléphones des voyageurs signent une adresse pour chaque fichier publié (`AdressesProches`, table `tere_follow_urls`, 90 jours, renouvelée quand il en reste moins de 60) et `tere_follow_feed` la donne tant que la journée est montrée. Contrepartie : une adresse déjà reçue reste valable jusqu'à sa date, même si la journée est retirée. Une photo qui n'arrive pas dit pourquoi au lieu d'un carré gris.
- **En clair d'office**, avec un bouton pour passer en sombre. Réglage à part de celui de Tere.
- **Même prénom sur iPhone** : l'adresse porte `?moi=`, lue seulement par l'app installée. Recopiée à quelqu'un d'autre, elle est ignorée et nettoyée.
