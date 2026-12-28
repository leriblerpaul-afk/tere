# Mise en route de Tere

À faire une seule fois, dans l'ordre. Compte 20 minutes, tout est gratuit.
Tere réutilise le Supabase, le Google et le Cloudflare de Tandem : il n'y a aucun compte à créer.

## 1. Installer les tables dans Supabase (3 min)

1. Ouvre <https://supabase.com/dashboard> et choisis **le projet de Tandem**.
2. Menu de gauche › **SQL Editor** › **New query**.
3. Ouvre [`supabase/tere.sql`](../supabase/tere.sql), clique sur l'icône **Copy raw file**, colle tout dans Supabase.
4. Clique sur **Run**. Le résultat attendu est : `Tere est prête : 8 tables installées.`

Ce script ajoute seulement des objets « tere ». Un test automatique vérifie que rien de Tandem ne change. Tu peux le relancer sans risque.

> Supabase peut afficher « Potential issue detected » : le script remplace ses propres règles d'accès. Confirme avec **Run this query**.

## 2. Donner à GitHub les accès (5 min)

Dépôt **tere** › **Settings** › **Secrets and variables** › **Actions** › **New repository secret**. Ce sont les mêmes valeurs que pour Tandem :

| Nom | Où la trouver |
| --- | --- |
| `SUPABASE_URL` | Supabase › bouton **Connect** en haut : `https://….supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase › **Project Settings** › **API Keys** : la clé `sb_publishable_…` |
| `CLOUDFLARE_ACCOUNT_ID` | la suite de 32 caractères après `dash.cloudflare.com/` |
| `CLOUDFLARE_API_TOKEN` | à créer dans Cloudflare, étapes juste en dessous |

**Créer le token Cloudflare** (écran de décembre 2026, [documentation](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)) :

1. Icône de profil › **Settings** › **API credentials** › **API tokens** › **Create token**.
2. **Token name** : `Tere GitHub`.
3. **Policies** › **Start from scratch** › **Start with an Account policy**.
4. Cherche `Cloudflare Pages` et coche **Edit**, rien d'autre.
5. **Token expiration** : **No expiration**. Laisse le filtre d'adresses IP vide.
6. **Continue to summary** › **Create token**, puis copie le code : il n'est affiché qu'une fois.

N'utilise jamais la clé `sb_secret_…` ni `service_role`.

## 3. Mettre la web app en ligne (5 min)

1. Ouvre la [pull request 8](https://github.com/leriblerpaul-afk/tere/pull/8) et clique sur **Merge pull request**, puis **Confirm merge**. Elle contient les huit lots : **c'est la seule à fusionner**. Les autres servent à relire lot par lot.
2. La mise en ligne part toute seule (onglet **Actions** › **Web app**).
3. À la fin du journal, l'étape « Publier » affiche l'adresse, normalement **https://tere-app.pages.dev**.

## 4. Autoriser la connexion Google (2 min)

Supabase › **Authentication** › **URL Configuration** › **Redirect URLs** › **Add URL**. Ajoute les deux, sans toucher à celles de Tandem :

- `https://tere-app.pages.dev/**` (l'adresse exacte de l'étape 3)
- `tere://auth/callback`

Rien à changer du côté de Google.

## 5. Installer sur l'iPhone (2 min)

1. Dans **Safari**, ouvre l'adresse de l'étape 3.
2. **Partager** › **Sur l'écran d'accueil** › **Ajouter**.
3. Ouvre **Tere depuis sa nouvelle icône**, puis connecte-toi avec le même compte Google que dans Tandem.

## 6. Installer sur Android (5 min)

Il faut d'abord les quatre secrets de signature. Tu peux reprendre **le fichier et le mot de passe de Tandem** (`kea-release.jks`) :

| Nom | Valeur |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | le fichier converti en texte (commande ci-dessous) |
| `ANDROID_KEYSTORE_PASSWORD` | son mot de passe |
| `ANDROID_KEY_ALIAS` | `kea` |
| `ANDROID_KEY_PASSWORD` | le même mot de passe |

Dans PowerShell, depuis le dossier du fichier (le texte arrive dans le presse-papiers) :

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\kea-release.jks")) | Set-Clipboard
```

Sur Mac : `base64 -i kea-release.jks | tr -d '\n' | pbcopy`

Ensuite :

1. Dépôt **tere** › **Releases** › **Draft a new release** › **Choose a tag** › écris `v1.0.0` › **Create new tag** › **Publish release**.
2. Environ 20 minutes plus tard, `Tere-1.0.0.apk` apparaît dans cette version.
3. Télécharge-le sur le téléphone et ouvre-le. Android demande d'autoriser l'installation depuis le navigateur.

Tere et Tandem s'installent côte à côte.

## 7. Vérifier à deux (15 min)

Suis les [dix vérifications sur vos téléphones](VERIFICATIONS-TELEPHONE.md) : ce sont celles que je ne peux pas faire à ta place.

## En cas de souci

| Symptôme | Solution |
| --- | --- |
| « Les tables de Tere ne sont pas encore installées » | Étape 1 |
| Après Google, retour à l'écran de connexion | Adresse absente des Redirect URLs (étape 4) |
| « Vérifier les secrets » échoue dans Actions | Le message nomme le secret manquant (étape 2 ou 6) |
| Une nouveauté n'apparaît pas sur l'iPhone | Ferme complètement l'app, puis rouvre-la deux fois |
