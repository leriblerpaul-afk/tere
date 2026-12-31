# Consignes pour les agents

Tere : app Expo (SDK 58) en français pour deux personnes, Android et web app iPhone. Lis `docs/PLAN.md` puis `docs/DECISIONS.md`.

## À ne jamais faire

- Mettre dans ce dépôt **public** une donnée réelle du voyage (dates, vols, lieux réservés), un prénom réel, un secret. Tests et captures : Alice, Bob, mai 2028.
- Modifier ou supprimer un objet de Tandem dans Supabase. Tout ce qui est à nous commence par `tere`. `supabase/tests/run.sh` le vérifie.
- Écrire un mot de tahitien sans source fiable citée. La ʻeta est `ʻ` (U+02BB), les macrons comptent.
- Inventer un prix, un horaire, une note ou un avis. Sans source : « à vérifier ».
- Ajouter un service payant, un compte Apple Developer, EAS Build, Google Places, ou aspirer un site d'avis. Les lieux d'Explorer viennent de sources libres (`scripts/lieux.mjs`), et les favoris Google Maps du fichier Takeout de la personne.
- Dessiner des motifs de tatouage ou des tiki.

## Comment c'est fait

- Les écrans lisent `useTripData()` / `useTrip()` et écrivent avec `store.save` ou `store.saveAll` (une transaction). Ils n'appellent jamais Supabase directement.
- Ajouter une colonne : `src/data/tables.ts` **et** `supabase/tere.sql` (`add column if not exists`). Le propriétaire doit alors relancer `tere.sql` : dis-le dans la pull request.
- Pas de clé étrangère entre tables `tere_*`, pas de suppression réelle (`deleted_at`).
- Dates et heures : `src/lib/dates.ts` et `src/lib/tz.ts`. Jamais `new Date()` pour une heure du voyage.
- Argent : `src/lib/money.ts`, en entiers.
- Couleurs via `useColors()`, textes via `<Text>`, cibles d'au moins 44 px, animations coupées si « Réduire les animations ».
- Reanimated avec React Compiler : `valeur.set(…)` et `valeur.get()`, pas `.value`.
- Un geste ou une animation : `useReducedMotion()` donne un simple fondu, et rien n'attend la fin (`Ouverture`, `Pose`, `Vague`).
- Services extérieurs : Open-Meteo et Wikimedia Commons seulement, gratuits et sans clé. N'y envoie jamais une adresse, une date précise ou un prénom.
- Versions web : fichiers `.web.ts(x)`. La web app est la vraie app iPhone, teste-la autant.

## Avant de dire « fait »

```bash
npm run typecheck && npm run lint && npm test
bash supabase/tests/run.sh ../kea/supabase/schema.sql
bash e2e/preparer.sh ../kea/supabase/schema.sql && bash e2e/tout.sh
```

Une dépendance native changée déclenche aussi `.github/workflows/android-essai.yml` : regarde son résultat.

Puis regarde les captures une par une, en clair et en sombre.
`npx expo install` peut être bloqué : les bonnes versions sont dans `node_modules/expo/bundledNativeModules.json`.

## Lien avec Tandem

`src/data/tandem.ts` écrit les échéances dans `events`, la table du calendrier de Tandem. Seulement des lignes avec `batch_id = TAHITI_LOT` : ne touche jamais aux autres, ni au schéma de Tandem.
