# Parcours en navigateur

Un faux Supabase (`serveur.mjs`) parle le même langage que le vrai, mais écrit dans un Postgres local
avec le schéma de Tandem, `tere.sql` et les vraies règles d'accès. Alice et Bob sont fictifs.

```bash
export PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres   # Postgres 16
bash e2e/preparer.sh ../kea/supabase/schema.sql               # base + construction de la web app
bash e2e/tout.sh                                              # tous les parcours, sur trois files (environ 30 s)
node e2e/parcours.mjs etape                                   # seulement ceux dont le nom contient « etape »
```

Playwright doit être installé (`npm i -g playwright && npx playwright install chromium`).
Les captures vont dans `docs/captures/` et doivent être regardées une par une.
`capture()` signale aussi les textes coupés, les débordements et les cibles de moins de 44 px.

Ce que cela ne vérifie pas : la vraie connexion Google, le vrai Safari et un vrai téléphone Android.
