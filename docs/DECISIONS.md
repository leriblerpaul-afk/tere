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

## Apparence

- **Bricolage Grotesque** (titres) et **Alegreya Sans** (textes), licence OFL, embarquées. La ʻeta (U+02BB) manquait à la première : elle a été dessinée (`scripts/polices.py`). Les polices modifiées portent un autre nom, comme la licence le demande.
- **Accent hibiscus légèrement assombri** (`#C92A36`) pour tenir le contraste AA.

## Web app iPhone

- **Tous les fichiers sont mis en réserve au premier passage**, même les écrans jamais ouverts (`scripts/precache.mjs`).
- **Une nouvelle version s'installe à la fermeture complète de l'app**, pour ne jamais casser une page ouverte.
