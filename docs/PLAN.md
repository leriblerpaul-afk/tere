# Plan de Tere

Tere prépare puis accompagne un voyage à deux en Polynésie française : application Android et web app pour iPhone.
Le plan est court exprès ; le détail des choix est dans [DECISIONS.md](DECISIONS.md).

## Idée directrice

- **Tout se lit et s'écrit sur le téléphone**, puis se synchronise. Le réseau est un bonus.
- **Le tīfaifai fait l'identité** : aplats francs, silhouettes découpées, un duo de couleurs et un motif par île ([planche de style](planche.html)).
- **Claude construit le voyage, Tere le garde** : import et export dans un format stable ([FORMAT-IMPORT.md](FORMAT-IMPORT.md)).

## Architecture

| Couche | Où | Rôle |
| --- | --- | --- |
| Écrans | `src/app/` | Expo Router, quatre onglets et leurs formulaires |
| Règles du voyage | `src/domain/` | fonctions pures testées : étapes, garde-fous, budget, import/export |
| Contenu | `src/content/` | îles, contours, infos pratiques, tâches, mots, toujours avec leurs sources |
| Données | `src/data/` | SQLite local, file d'envoi, synchro, fichiers |
| Serveur | `supabase/tere.sql` | tables `tere_*`, règles d'accès, bucket privé, dans le projet Supabase de Tandem |
| Dessin | `src/design/`, `src/theme/` | motifs, ciels, deux thèmes au contraste vérifié |

## Lots

Une branche et une pull request par lot, empilées dans cet ordre.

1. **Socle** : projet, identité, connexion, espace à deux, synchro, `tere.sql`, vérifications automatiques, web app.
2. **Itinéraire** : étapes, journées, éléments, statuts, garde-fous.
3. **Import et export Claude, puis Idées.**
4. **Budget** : dépenses, équilibre, prévu / engagé / payé, convertisseur.
5. **Préparatifs** : tâches, valises, rappels, contenu recherché et sourcé.
6. **Carte illustrée.**
7. **Documents, photos, infos pratiques, météo, « Prêt pour le départ ».**
8. **Finitions** : animations, accessibilité, performance, première version.

## Vérifications

- Typage, lint, tests unitaires.
- `tere.sql` joué deux fois sur le vrai schéma de Tandem, qui doit rester identique, puis règles d'accès avec trois personnes.
- Parcours dans un vrai navigateur, sur une vraie base Postgres : [e2e/README.md](../e2e/README.md).
