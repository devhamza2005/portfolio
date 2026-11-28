# Portfolio — Hamza Fanoune

[![CI](https://github.com/devhamza2005/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/devhamza2005/portfolio/actions/workflows/ci.yml)

Portfolio personnel de **Hamza Fanoune**, développeur Full Stack Java (Spring Boot / React), basé à Casablanca.

---

## 1. Présentation

Ce dépôt n'est pas un template statique. C'est une **application full-stack avec un CMS intégré** :
tout le contenu affiché (profil, projets, expériences, formations, certifications, compétences,
technologies, services, réalisations, roadmap…) est stocké dans PostgreSQL et s'édite depuis
un back-office privé, `/admin`. Ajouter un projet ne demande **aucune modification de code**.

Le site public est disponible en **français, anglais et arabe** (avec mise en page RTL).

---

## 2. Fonctionnalités principales

### Site public
| Zone | Contenu |
|---|---|
| Hero | Nom, titre, accroche, disponibilité, téléchargement du CV, liens sociaux |
| Statistiques | Chiffres clés animés |
| Sections numérotées | À propos · Services · Compétences · Technologies · Engineering Lab · Architecture Lab · Parcours · Formation · Projets · Roadmap · GitHub · Certifications · Réalisations · Contact |
| Projets | `/[locale]/projects` (filtres par catégorie) et études de cas `/[locale]/projects/[slug]` |
| Engineering Lab | 6 extraits de code coloré côté serveur, exécution **simulée** (aucun code n'est exécuté) |
| Architecture Lab | Diagramme interactif, 4 vues (monolithe, REST, microservices, déploiement) |
| Roadmap | Frise interactive en 10 étapes du cycle de vie de chaque projet, **administrable** |
| GitHub Stats | API publique GitHub, mise en cache 1 h, sans jeton |
| Developer Terminal | Interpréteur de commandes prédéfinies (`help`, `projects`, `open <n>`…), sans exécution système |
| Command Palette | Navigation, langue, thème, CV, GitHub — recherche insensible aux accents |
| Thème | Clair / sombre |
| Transverse | Barre de progression, navbar avec section active, animations respectant `prefers-reduced-motion` |

Chaque section **se masque d'elle-même** lorsqu'elle n'a pas de donnée.

### Back-office `/admin`
Tableau de bord, CRUD de 14 ressources de contenu, médiathèque, boîte de réception des messages,
traductions EN/AR, profil. Détails en [§ 11](#11-fonctionnement-du-cms).

---

## 3. Stack technique

| Couche | Technologie (version installée) |
|---|---|
| Framework | Next.js **16.3** — App Router, Server Components, Server Actions, Cache Components |
| UI | React **19.2**, Tailwind CSS **v4**, Radix UI, Motion, lucide-react |
| Langage | TypeScript strict (`noUncheckedIndexedAccess`) |
| Base de données | PostgreSQL (Neon en production) via Prisma **7.9** + `@prisma/adapter-pg` |
| Authentification | Auth.js **v5** (Credentials) + Argon2id, sessions JWT 8 h |
| Autorisation | RBAC maison (`ADMIN` / `EDITOR`) appliqué côté serveur |
| Validation | Zod **v4** (formulaires, Server Actions, variables d'environnement) |
| Médias | `StorageProvider` interchangeable : Cloudinary (production) ou disque local (dev) |
| Email | Resend (API REST, facultatif) |
| Limitation de débit | Upstash Redis (API REST, recommandé en production) avec repli mémoire |
| Tests | Vitest 4 (+ happy-dom, couverture v8) |
| CI | GitHub Actions |
| Hébergement | Vercel |

Aucune dépendance npm n'a été ajoutée pour Resend ni pour Upstash : les deux sont appelés par `fetch`.

---

## 4. Architecture générale

```
            ┌────────────── Navigateur ──────────────┐
            │  pages prérendues  ·  composants client │
            └───────────────┬────────────────────────┘
                            │
   src/proxy.ts  ── préfixe de langue (/ → /fr) · redirection /admin → /login (confort)
                            │
   ┌────────────────────────┴────────────────────────────┐
   │ (public)/[locale]          (admin)/admin  /login     │
   │ Server Components          requireAdmin / requirePermission (sécurité réelle)
   │       │                          │                   │
   │ server/queries  (use cache   server/actions (Server Actions :
   │  + cacheTag)                  permission → Zod → Prisma → updateTag)
   └───────┬──────────────────────────┬──────────────────┘
           │                          │
        Prisma ── PostgreSQL       Cloudinary · Resend · Upstash · GitHub API
```

- **Lecture** : fonctions `use cache` balisées (`cacheTag`). Le visiteur reçoit du HTML prérendu.
- **Écriture** : chaque Server Action vérifie la session et la permission, valide avec Zod,
  écrit, puis invalide les balises concernées (`updateTag`) — le site public se met à jour au
  rechargement suivant.
- **CRUD déclaratif** : une entité administrable = un modèle Prisma + un schéma Zod + un
  descripteur dans `src/resources/`. Les écrans de liste et de formulaire sont générés.

---

## 5. Arborescence

```
prisma/
├─ schema.prisma            Modèle de données complet
├─ migrations/              Migrations versionnées (à appliquer avec db:deploy)
├─ seed.ts                  Amorçage idempotent (contenu + compte admin)
├─ seed-data.ts / seed-content.ts / seed-roadmap.ts
src/
├─ app/
│  ├─ (public)/[locale]/    Site public localisé (fr | en | ar) : accueil, projets, études de cas
│  ├─ (admin)/admin/        Back-office : tableau de bord, [resource], media, messages, profile, translations
│  ├─ (admin)/login/        Connexion
│  ├─ (admin)/design-system Vitrine des composants (développement uniquement — 404 en production)
│  ├─ api/                  /api/auth (Auth.js) · /api/upload
│  ├─ sitemap.ts · robots.ts · manifest.ts · icon.tsx · apple-icon.tsx
│  └─ globals.css           Design system (tokens CSS)
├─ components/              ui · motion · layout · sections · projects · admin · terminal · command-palette · seo
├─ config/                  Ordre des sections, navigation, architecture, roadmap (étapes), extraits de code
├─ lib/                     Logique pure et testée : auth/permissions, rate-limit, email, roadmap,
│                           i18n, terminal, command, code, github, upload, safe-redirect, seo…
├─ messages/                Dictionnaires fr.json · en.json · ar.json
├─ resources/               Descripteurs CRUD (génèrent le back-office)
├─ schemas/                 Schémas Zod
├─ server/
│  ├─ actions/              Server Actions (auth, contact, ressources, médias, traductions)
│  ├─ queries/              Lectures mises en cache
│  ├─ storage/              Cloudinary | local
│  ├─ auth.ts · guards.ts · rate-limit.ts · notifications.ts · db.ts
│  └─ …
└─ proxy.ts                 Middleware (renommé « proxy » dans Next.js 16)
```

---

## 6. Prérequis

- **Node.js 24** (version utilisée par la CI) et npm (le dépôt utilise `package-lock.json`).
- **PostgreSQL 16+** — Neon en production ; une base locale ou Docker suffit en développement.
- Facultatif : comptes Cloudinary, Resend, Upstash (offres gratuites suffisantes).

---

## 7. Installation locale

```bash
# 1. Dépendances (installation reproductible depuis le lockfile ; lance aussi prisma generate)
npm ci

# 2. Variables d'environnement
cp .env.example .env          # puis compléter — voir § 8

# 3. Base de données (⚠️ sur une base de DÉVELOPPEMENT, jamais celle de production par erreur)
npm run db:deploy             # applique les migrations versionnées
npm run db:seed               # contenu initial + compte admin (ADMIN_EMAIL / ADMIN_PASSWORD)

# 4. Lancer
npm run dev                   # http://localhost:3000  → redirige vers /fr
                              # back-office : http://localhost:3000/login
```

> `db:deploy` et non `db:push` : le dépôt contient des migrations versionnées. `db:push`
> écrirait le schéma sans les enregistrer, et la base divergerait de l'historique.

---

## 8. Variables d'environnement

Liste complète et commentée dans [`.env.example`](.env.example). Aucun secret n'est versionné :
`.env*` est ignoré par git, sauf `.env.example` qui ne contient que des valeurs d'exemple.
Les variables serveur sont validées par Zod au démarrage (`src/lib/env.ts`).

| Variable | Requis | Rôle |
|---|---|---|
| `DATABASE_URL` | oui | Connexion PostgreSQL (Neon : chaîne **poolée**) |
| `DIRECT_DATABASE_URL` | recommandé | Connexion directe (migrations, seed) |
| `AUTH_SECRET` | oui | Secret Auth.js, ≥ 16 caractères (`npx auth secret`). Sert aussi au HMAC des clés de limitation |
| `AUTH_URL` | prod | URL publique du site |
| `NEXT_PUBLIC_SITE_URL` | oui | URL canonique (SEO, sitemap). `localhost` ⇒ `noindex` volontaire |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | seed | Lues uniquement par `db:seed` |
| `STORAGE_PROVIDER` | prod | `cloudinary` (obligatoire en production) ou `local` |
| `CLOUDINARY_*` | prod | Identifiants Cloudinary |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | recommandé en prod | Limitation de débit distribuée (§ 15). `KV_REST_API_URL` / `KV_REST_API_TOKEN` reconnus aussi |
| `RATE_LIMIT_FAIL_CLOSED` | facultatif | `login` et/ou `contact` : refus pendant une panne d'Upstash (§ 15) |
| `RESEND_API_KEY` / `CONTACT_FROM_EMAIL` / `CONTACT_TO_EMAIL` | facultatif | Notification email des messages (§ 14) |

---

## 9. PostgreSQL et Prisma

- Schéma : `prisma/schema.prisma`. Client généré dans `src/generated/prisma` (ignoré par git).
- Prisma 7 : les URL ne sont pas dans le schéma mais dans `prisma.config.ts` (CLI) et
  `src/server/db.ts` (runtime, adaptateur `pg`).
- Migrations :

| Migration | Contenu |
|---|---|
| `20260810005608_init` | Modèle initial |
| `20260813172318_add_content_translations` | Table `translations` (contenu EN/AR) |
| `20261128151643_add_project_roadmap` | Tables `roadmap_projects`, `roadmap_stages`, enum `RoadmapStageStatus` — **purement additive** |

- **`npm run db:seed`** — idempotent et **non destructif par défaut** : il crée les lignes
  absentes et laisse **intactes** les lignes existantes (contenu, ordre, collections enfants,
  traductions). Il est donc sans risque pour le contenu édité dans `/admin`.
  - Réécriture explicite du contenu de référence : `SEED_OVERWRITE=true npm run db:seed`.
    Refusée sur une base distante, sauf ajout de `SEED_ALLOW_REMOTE=true`.
  - Le bilan affiche le nombre de lignes créées, laissées intactes et réécrites.
- **`npm run db:import-roadmap`** — n'importe **que** la roadmap (§ 16) ; simulation par
  défaut, `-- --apply` pour écrire.

---

## 10. Authentification et permissions

**Authentification** — Auth.js v5, fournisseur Credentials :
- mots de passe en **Argon2id** ; temps de réponse constant pour un email inconnu (anti-énumération) ;
- session **JWT** en cookie httpOnly, 8 h ;
- **le rôle est relu en base** à chaque vérification : un compte supprimé ou rétrogradé perd ses
  droits immédiatement, sans attendre l'expiration du jeton ;
- limitation de débit appliquée dans `authorize()` : elle couvre le formulaire `/login` **et**
  l'endpoint `/api/auth/callback/credentials` appelé directement ;
- redirection après connexion limitée aux chemins internes (`src/lib/safe-redirect.ts`,
  y compris les variantes `//…` et `/\…`).

**Autorisation (RBAC)** — matrice unique dans [`src/lib/auth/permissions.ts`](src/lib/auth/permissions.ts) :

| Permission | ADMIN | EDITOR |
|---|:-:|:-:|
| Tableau de bord | ✅ | ✅ |
| Contenu public (projets, expériences, stack, roadmap…) | ✅ | ✅ |
| Traductions | ✅ | ✅ |
| Téléverser / modifier des médias | ✅ | ✅ |
| Supprimer définitivement un média | ✅ | ❌ |
| Messages de contact | ✅ | ❌ |
| Profil (identité, CV, SEO) | ✅ | ❌ |
| Utilisateurs (réservé, aucun écran) | ✅ | ❌ |

Les permissions sont vérifiées **côté serveur** au début de chaque Server Action
(`requirePermissionOrThrow`), de chaque page sensible (`requirePermission`) et de `/api/upload`.
Le menu masque les entrées interdites, mais ce n'est qu'un confort. Un test statique fait échouer
la CI si une nouvelle Server Action n'appelle pas `requirePermissionOrThrow`.

Il n'existe pas d'écran de gestion des utilisateurs : les comptes sont créés par le seed (ADMIN).
`src/proxy.ts` n'est **pas** une protection (le cookie n'y est pas vérifié cryptographiquement).

---

## 11. Fonctionnement du CMS

- **Ressources** (`src/resources/`) : Projets, Roadmap, Expériences, Formations, Certifications,
  Réalisations, Compétences, Technologies, Services, Catégories, Statistiques, Liens sociaux,
  Qualités, Langues — plus Profil et Messages (écrans dédiés).
- Types de champs : texte, email, URL, couleur, zone de texte, markdown, slug, nombre, date,
  interrupteur, liste, tags, icône, image, fichier, galerie, relation, répéteur.
- Listes : recherche instantanée, bascule publié/vedette, **glisser-déposer** pour l'ordre.
- Collections enfants (fonctionnalités, défis, métriques, images, missions, étapes) :
  **synchronisées ligne à ligne** à l'enregistrement — une ligne conservée garde son identifiant,
  donc ses traductions EN/AR ; seules les lignes retirées sont supprimées (avec leurs traductions).
- Tableau de bord : compteurs, derniers messages (ADMIN), brouillons, tâches restantes.

**Ajouter une entité** : modèle Prisma + migration → schéma Zod (`src/schemas`) → descripteur
(`src/resources/*.resource.ts`) → l'enregistrer dans `src/resources/index.ts` (et dans
`PrismaModelKey`). Aucun écran ni action à écrire.

---

## 12. Internationalisation FR / EN / AR — implémentée

- URL préfixées : `/fr`, `/en`, `/ar`. `src/proxy.ts` redirige `/` vers `/fr` (307).
- Arabe en **RTL** (`dir="rtl"`) ; terminal et code restent en LTR.
- Textes d'interface : `src/messages/{fr,en,ar}.json`.
- Contenu de la base : traductions EN/AR dans la table `translations`, éditées dans
  `/admin/translations` (le français, langue source, est en lecture seule sur cet écran).
- Les versions `en` et `ar` sont marquées `noindex` (choix délibéré, `NOINDEX_LOCALES`).
- Le back-office reste francophone.

---

## 13. Médias

- Téléversement via `/api/upload` : session + permission `media.upload`, contrôle du type et de la
  taille annoncés, **puis des octets réels** (signature), SVG refusé (risque XSS).
  Limites : 5 Mo par image, 10 Mo par PDF.
- Fournisseur : Cloudinary en production — **obligatoire sur Vercel**, dont le disque est
  éphémère ; `local` (`public/uploads/`) en développement.
- Suppression : refusée si le média est encore utilisé ; retire aussi le fichier chez Cloudinary.

---

## 14. Formulaire de contact et notifications

1. Validation Zod, champ piège (honeypot), limitation **3 envois / heure / IP**.
2. Le message est **toujours enregistré en base** et consultable dans `/admin/messages`.
3. **Après** l'enregistrement et après la réponse au visiteur (`after()`), une notification est
   envoyée par Resend **si** `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` et `CONTACT_TO_EMAIL` sont
   renseignées :
   - destinataire : `CONTACT_TO_EMAIL` ; `Reply-To` : l'adresse du visiteur ;
   - contenu : nom, email, sujet, message, date de réception, lien vers `/admin/messages` ;
   - tout contenu du visiteur est **échappé** (aucune injection HTML possible) ;
   - clé d'idempotence = identifiant du message (pas de doublon) ;
   - une panne de Resend est journalisée et **n'affecte ni le message ni le visiteur**.
4. Aucune réponse automatique n'est envoyée au visiteur.

Sans configuration Resend, rien n'est envoyé : comportement d'origine.

---

## 15. Limitation de débit

| Règle | Limite | Point d'application |
|---|---|---|
| Règle | Nominal | Mode dégradé | Point d'application |
|---|---|---|---|
| Connexion | 5 tentatives / 5 min / IP | 3 | `authorize()` (formulaire **et** endpoint Auth.js) |
| Contact | 3 envois / heure / IP | 2 | `sendContactMessage` |

- **Upstash configuré** : compteurs partagés par toutes les instances serverless (opération
  atomique `EVAL` Lua, expiration automatique, délai max 1,5 s) — limites nominales.
- **Upstash injoignable** : **disjoncteur de 30 s** (Upstash n'est plus interrogé, donc aucune
  latence ajoutée), repli sur la mémoire locale en **mode dégradé** (limites réduites), une
  alerte dans les logs par fenêtre. La protection n'est jamais coupée.
- **Upstash absent en production** : mode dégradé **permanent** (chaque instance compte seule,
  la limite nominale y serait N fois trop permissive) ; avertissement unique au démarrage.
- **Upstash absent en développement** : mémoire locale, limites nominales.
- `RATE_LIMIT_FAIL_CLOSED=login` (facultatif) : la connexion est **refusée** pendant une panne
  d'Upstash au lieu de se replier — plus sûr, mais vous bloque aussi le temps de la panne.
- Le magasin mémoire est plafonné (10 000 compteurs) contre la saturation par rotation d'IP.
- Les clés sont des **HMAC-SHA256** de l'IP (secret `AUTH_SECRET`) : aucune IP n'est envoyée en clair.
- IP lue dans `x-vercel-forwarded-for`, puis `x-forwarded-for`, puis `x-real-ip`.

---

## 16. Roadmap des projets

- Données en base : `RoadmapProject` (nom, technologies, étude de cas liée facultative, visibilité,
  ordre) et `RoadmapStage` (étape, statut `NOT_STARTED` / `IN_PROGRESS` / `COMPLETED` / `BLOCKED`,
  précision, dates de début et de fin facultatives).
- Édition : **`/admin/roadmap`** (permission `content.manage`) ; ordre des projets par glisser-déposer.
- Les 10 étapes et leurs textes (nom, description, livrables) restent définis dans
  `src/config/roadmap.ts` et traduits dans les dictionnaires ; la frise publique les affiche
  toujours dans l'ordre du cycle de vie.
- Une étape non renseignée s'affiche « à venir » : rien n'est déduit ni inventé.
- **Repli** : tant que la table est vide ou absente (migration pas encore appliquée), le site
  affiche les données d'origine de `src/config/roadmap.ts`. Le build ne peut pas échouer pour
  cette raison.
- Reprise des données d'origine, **sans toucher au reste de la base** :
  ```bash
  npm run db:import-roadmap              # simulation : affiche ce qui serait créé
  npm run db:import-roadmap -- --apply   # import réel
  ```
  Ne crée que les projets de roadmap absents (clé stable), ne modifie jamais un projet déjà
  présent, n'écrit dans aucune autre table, et s'arrête si la migration n'est pas appliquée.

---

## 17. Tests et qualité

```bash
npm run lint            # ESLint
npx next typegen        # types de routes (nécessaire avant typecheck sur une machine neuve)
npm run typecheck       # tsc --noEmit
npm run test:run        # Vitest, une passe
npm run test:coverage   # couverture (src/lib, src/config)
```

La suite couvre la logique pure (terminal, palette, coloration, i18n, dates, upload, GitHub,
sections, architecture, roadmap) ainsi que : RBAC, limitation de débit (y compris multi-instances,
concurrence, panne du stockage), notifications email (échappement, pannes), protection contre les
redirections ouvertes, et un test d'intégration de l'action de contact.

> **Windows** : lancez Vitest depuis un chemin dont la lettre de lecteur est en majuscule
> (`C:\…`). Un terminal ouvert en `c:\…` (fréquent dans VS Code) provoque
> « Vitest failed to find the runner » sur tous les fichiers.

---

## 18. CI/CD

`.github/workflows/ci.yml`, à chaque push et pull request sur `main` : `npm ci` → lint →
`next typegen` → typecheck → tests → `prisma migrate deploy` + `db:seed` sur un **PostgreSQL
éphémère** (aucun secret requis) → `npm run build`.

---

## 19. Déploiement Vercel

1. **Base** — depuis votre machine, sur la base Neon de production, *après relecture* :
   ```bash
   npm run db:deploy                      # migrations en attente (dont add_project_roadmap)
   npm run db:import-roadmap              # simulation
   npm run db:import-roadmap -- --apply   # reprise de la roadmap d'origine, rien d'autre
   ```
   Le build interroge la base pour prérendre les pages : Neon doit être joignable pendant le build.
2. **Variables** (Production, Preview, Development) : voir § 8. En production :
   `STORAGE_PROVIDER=cloudinary`, `AUTH_SECRET` distinct du local, URLs en `https://`.
3. **Build** : automatique (`npm run build` = `prisma generate && next build`).

---

## 20. Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` / `npm run start` | Build et serveur de production |
| `npm run lint` · `npm run typecheck` | Qualité |
| `npm test` · `npm run test:run` · `npm run test:coverage` | Tests |
| `npm run db:deploy` | Applique les migrations en attente |
| `npm run db:migrate` | Crée et applique une migration (**développement uniquement**) |
| `npm run db:push` | Pousse le schéma sans migration — dépannage uniquement |
| `npm run db:seed` | Amorçage idempotent, création seulement (existant intact) |
| `npm run db:import-roadmap` | Import de la roadmap seule (simulation ; `-- --apply` pour écrire) |
| `npm run db:studio` | Prisma Studio |

---

## 21. Bonnes pratiques de sécurité

- Ne jamais versionner `.env` ; un `AUTH_SECRET` différent par environnement.
- Configurer Upstash en production pour une limitation de débit globale.
- Garder `STORAGE_PROVIDER=cloudinary` sur Vercel.
- Toute nouvelle Server Action doit commencer par `requirePermissionOrThrow(...)` (vérifié en CI).
- Ne jamais lancer `db:migrate` ou `db:push` contre la base de production ; relire les migrations
  avant `db:deploy`.
- En-têtes appliqués : `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` ;
  `/admin` en `noindex` et `no-store`.

---

## 22. Limitations connues

| Limitation | Détail |
|---|---|
| Traductions perdues avant le correctif | Les traductions EN/AR de sous-éléments perdues lors d'enregistrements antérieurs ne sont pas récupérables automatiquement (anciens identifiants). Les lignes orphelines restent dans `translations`, sans effet. |
| Précisions d'étape de la roadmap | Saisies en français uniquement (non reliées à `translations`). |
| Échange d'étapes de roadmap | Permuter les étapes de deux lignes en un seul enregistrement peut heurter la contrainte « une étape par projet » ; procéder en deux enregistrements. |
| Limitation de débit hors Vercel | Sans proxy de confiance, les en-têtes d'IP sont falsifiables. Sans Upstash, la limite est par instance (réduite en production). |
| Comptes | Pas d'écran de gestion des utilisateurs ; création par le seed. |
| Médiathèque (EDITOR) | Le bouton « Supprimer » reste visible ; l'action est refusée côté serveur avec un message. |
| Code Runner | Exécution simulée : résultats prédéfinis, aucun code n'est exécuté. |

---

## Licence

Code sous licence MIT. Le contenu éditorial, les images et le CV sont la propriété de Hamza Fanoune.
