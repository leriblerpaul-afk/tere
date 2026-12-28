# Tere

*Tere* veut dire « voyage » en tahitien. L'app prépare puis accompagne un voyage à deux en Polynésie française : itinéraire, idées, budget partagé, préparatifs, documents. Tout marche hors ligne.

- **Android** : APK signé, construit par GitHub Actions.
- **iPhone** : web app ajoutée à l'écran d'accueil depuis Safari.

Le dépôt est public et ne contient aucune donnée réelle : le voyage vit dans la base privée de ses deux propriétaires.

## Commencer

- Mettre l'app en service : [docs/MISE-EN-ROUTE.md](docs/MISE-EN-ROUTE.md)
- Préparer un voyage avec Claude et l'importer : [docs/FORMAT-IMPORT.md](docs/FORMAT-IMPORT.md)
- Vérifier sur les téléphones : [docs/VERIFICATIONS-TELEPHONE.md](docs/VERIFICATIONS-TELEPHONE.md)
- Comprendre les choix : [docs/PLAN.md](docs/PLAN.md) et [docs/DECISIONS.md](docs/DECISIONS.md)

## Développer

```bash
npm ci
cp .env.example .env.local   # adresse et clé publique Supabase
npm start
npm run typecheck && npm run lint && npm test
```

Règles d'accès : `bash supabase/tests/run.sh <schema.sql de Tandem>`. Parcours complets : [e2e/README.md](e2e/README.md).

## Crédits

- Contours des îles : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), licence ODbL.
- Mots du voyage : repris du dépôt reo-tahiti, avec leurs sources (Académie tahitienne, Bulletin officiel, Direction de la culture, D. T. Tryon).
- Météo : [Open-Meteo](https://open-meteo.com/), CC BY 4.0. Photos libres : Wikimedia Commons, auteur et licence affichés sur chaque photo.
- Polices : Bricolage Grotesque et Alegreya Sans, licence OFL (`assets/fonts/`), modifiées et renommées.
- Base technique reprise de [Tandem](https://github.com/leriblerpaul-afk/kea).
