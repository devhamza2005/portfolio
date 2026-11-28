# Rapport de stabilisation technique — Portfolio Hamza Fanoune

- **Date** : 28 novembre 2026 (deux phases dans la même journée)
- **Branche** : `fix/stabilization`, créée depuis `main` (`8c1f460`). **11 commits locaux, non poussés.**
- **Environnement de validation** : Windows 11, Node 24.22.0, npm 11.19.1. Cluster PostgreSQL 18
  **temporaire et isolé** (`initdb` dans le dossier scratchpad de la session, port 54331, arrêté après
  usage). **Aucune opération sur Neon, aucun push, aucun déploiement.**

---

## 1. Executive Summary

**État initial.**
- Le fichier `.git/index` avait disparu : Git affichait 247 fichiers « supprimés ». Le dépôt lui-même était sain (`git fsck` ne signalait rien).
- 4 fichiers manquaient réellement sur le disque, dont `package.json`.
- Le cache Turbopack de `.next` était corrompu.
- Défauts trouvés à l'audit :
  - brute-force possible via l'endpoint Auth.js direct ;
  - redirection ouverte après connexion ;
  - icônes PNG en 404 ;
  - rôle figé 8 h dans le JWT ;
  - RBAC inexistant ;
  - aucune notification email ;
  - Roadmap codée en dur ;
  - **perte des traductions EN/AR** des sous-éléments à chaque enregistrement ;
  - **`db:seed` qui écrasait le contenu édité dans l'admin**.

**Phase 1** (FIX-01 à FIX-07) : dépôt réparé, rate limiting distribué, RBAC, notifications Resend, Roadmap administrable, README.

**Phase 2** (cette mission) :
- branche `fix/stabilization` créée, avec les 7 commits proposés ;
- bug de perte des traductions corrigé ;
- repli du rate limiting durci en production ;
- `db:seed` rendu non destructif par défaut ;
- script dédié `db:import-roadmap` ajouté ;
- 3 commits supplémentaires pour ces correctifs, plus un commit de documentation.

**État final.**
- Lint : 0 erreur, 0 warning. Typecheck : OK.
- **286/286 tests** (164 à la baseline), répartis sur 24 fichiers.
- **Build de production : OK**, sans warning.
- **Chacun des 10 commits de code passe isolément** le typecheck, le lint et les tests.
- Tests d'intégration réels passés (serveur de production sur la base isolée) : routes, langues, RTL, brute-force, mode dégradé, RBAC, Roadmap, conservation des traductions, sûreté du seed, import de la Roadmap.
- Le design n'est pas modifié.

**Verdict : READY WITH CONDITIONS** (voir § 9).

---

## 2. Tableau de suivi

| ID | Description | Priorité | Statut | Tests | Blocages |
|---|---|---|---|---|---|
| PHASE-0 | Audit préalable et sauvegarde | — | COMPLETED | — | — |
| FIX-01 | Réparation de l'index Git | P0 | COMPLETED | `fsck` OK, index cohérent | — |
| FIX-02 | Restauration des 4 fichiers manquants | P0 | COMPLETED | build et rendu | — |
| QA-01 | Validation initiale | — | COMPLETED | lint, typecheck, 164 tests, build, HTTP | Tests en navigateur non exécutés |
| FIX-03 | Rate limiting distribué | P1 | PARTIALLY_COMPLETED | 37 tests (+ limites testées dans l'action de contact) + brute-force réel | Compte Upstash à créer (§ 6) |
| FIX-04 | RBAC (option A) | P1 | COMPLETED | 37 tests + appels réels | — |
| FIX-05 | Notifications Resend | P2 | PARTIALLY_COMPLETED | 18 tests | Clé et domaine Resend (§ 6) |
| FIX-06 | Roadmap dynamique | P2 | VALIDATION_REQUIRED | 13 tests + E2E | Migration non appliquée sur Neon ; données « University » à confirmer |
| FIX-07 | README | P3 | COMPLETED | commandes exécutées | — |
| QA-02 | Validation finale (phase 1) | — | COMPLETED | § 4 | — |
| **P2-01** | Branche et 7 commits | — | COMPLETED | chaque commit vérifié isolément | — |
| **P2-02** | Bug de perte des traductions EN/AR | P1 | COMPLETED | 8 tests + E2E réel | — |
| **P2-03** | Repli sécurisé du rate limiting en production | P1 | COMPLETED | 8 nouveaux tests + E2E réel | — |
| **P2-04** | Audit et sécurisation de `db:seed` | P0 | COMPLETED | E2E réel (empreinte inchangée) | — |
| **P2-05** | Script d'import de la Roadmap seule | P2 | COMPLETED | 5 scénarios réels | Exécution sur Neon laissée à toi |
| **P2-06** | Tests, lint, typecheck, build | — | COMPLETED | § 4 | — |
| **P2-07** | Mise à jour de ce rapport et du README | — | COMPLETED | — | — |

---

## 3. Détail des corrections

### Phase 2

#### P2-01 — Branche et commits

- Branche `fix/stabilization` créée depuis `main` (HEAD `8c1f460`).
- Les 7 commits proposés ont été créés tels quels. Quatre fichiers mélangeaient deux sujets (`contact.actions.ts` et `env.ts` : rate limiting et Resend ; `.env.example` : Upstash et Resend ; `auth.actions.ts` : redirection et rate limiting). Pour ceux-là, des **versions intermédiaires** ont été construites directement dans l'index (`git hash-object` + `update-index`), sans toucher au working tree : chaque commit ne contient que son sujet.
- **Vérification** : chaque commit a été extrait dans un worktree temporaire et a passé `prisma generate`, `next typegen`, `tsc`, `eslint` et `vitest`.

| Commit | Sujet | tsc | lint | tests |
|---|---|---|---|---|
| `bbfd341` | fix(proxy): serve generated icons outside locale prefix | ✅ | ✅ | 164 |
| `c4f3b22` | fix(auth): block open redirect variants after login | ✅ | ✅ | 174 |
| `30c8512` | feat(security): distributed rate limiting covering every sign-in path | ✅ | ✅ | 204 |
| `0e90bf2` | feat(auth): server-side RBAC for ADMIN and EDITOR | ✅ | ✅ | 241 |
| `566cbef` | feat(contact): Resend notification after message is stored | ✅ | ✅ | 259 |
| `a1f0a27` | feat(roadmap): manage project roadmap from the CMS | ✅ | ✅ | 271 |
| `03df1a2` | docs: rewrite README | ✅ | ✅ | 271 |
| `09ea06b` | fix(cms): keep nested row ids so EN/AR translations survive saves | ✅ | ✅ | 279 |
| `5004344` | fix(security): harden rate-limit fallback in production | ✅ | ✅ | 286 |
| `31a5dcd` | fix(seed): never overwrite existing data by default; add roadmap import | ✅ | ✅ | 286 |
| *(à venir)* | docs: update README and stabilization report | — | — | — |

#### P2-02 — Perte des traductions EN/AR

- **Problème** : enregistrer un projet ou une expérience dans l'admin faisait perdre les traductions EN/AR de ses fonctionnalités, défis, métriques, légendes d'images et missions. Les étapes de Roadmap avaient le même problème.
- **Cause** : trois maillons, confirmés par lecture du code puis par un test réel.
  1. `recordToFormValues` (`src/server/queries/resource.ts`) n'envoyait pas l'`id` des lignes enfants au formulaire.
  2. Les schémas Zod des lignes enfants supprimaient `id`, comme toute clé inconnue.
  3. `replaceNested` (`src/server/actions/resource.actions.ts`) faisait `deleteMany` puis `createMany` : nouveaux identifiants, et traductions (indexées par `entityId`) orphelines.
- **Solution** :
  - le formulaire reçoit et renvoie l'`id` de chaque ligne enfant ; un nouveau helper `nestedRowId()` est ajouté aux 6 schémas concernés ;
  - nouveau plan pur `planNestedSync()` (`src/lib/nested-sync.ts`) : une ligne portant l'id d'un enfant **de ce parent** est mise à jour (id conservé), toute autre ligne est créée, un enfant absent de la saisie est supprimé ;
  - **sécurité** : un id forgé ou appartenant à un autre parent n'est **jamais** mis à jour, il devient une création ;
  - les traductions des lignes réellement supprimées sont supprimées avec elles, et les balises de cache `translations:*` sont invalidées ;
  - les tables de liaison N-N (technologies) gardent la réécriture complète, car elles n'ont pas de traductions.
- **Fichiers créés** : `src/lib/nested-sync.ts`, `src/lib/nested-sync.test.ts`.
- **Fichiers modifiés** : `src/server/actions/resource.actions.ts`, `src/server/queries/resource.ts`, `src/schemas/{common,project,career,roadmap}.schema.ts`.
- **Tests** : 8 tests unitaires (mise à jour sur place, réordonnancement, création et suppression, id jamais écrit dans les données, id étranger, doublon d'id, liste vide, parent neuf).
- **Test réel** (serveur de production, base isolée) :
  - préparation : une traduction EN posée sur la 1ʳᵉ fonctionnalité d'un projet et une autre sur son dernier défi ;
  - scénario : enregistrement via `updateResourceAction` avec la fonctionnalité déplacée en dernier, une nouvelle fonctionnalité ajoutée et le dernier défi supprimé ;
  - résultat :
    - **12 identifiants conservés sur 12**, et 13 fonctionnalités au total ;
    - la traduction EN **survit et s'affiche sur `/en`**, `/fr` reste en français ;
    - le défi et sa traduction sont supprimés ;
    - la page d'édition transmet bien les `id` au formulaire.
- **Risques résiduels** :
  - les traductions perdues lors d'enregistrements **antérieurs** ne sont pas récupérables automatiquement. Leurs lignes orphelines restent en base, sans effet ;
  - permuter les étapes de deux lignes de Roadmap en un seul enregistrement peut heurter la contrainte « une étape par projet ». Il suffit d'enregistrer en deux fois. Documenté dans le README.

#### P2-03 — Repli sécurisé du rate limiting en production

- **Problème** :
  - en cas de panne d'Upstash, chaque requête attendait le délai de 1,5 s avant le repli, ce qui transformait la panne en levier de déni de service ;
  - chaque requête produisait une ligne d'erreur dans les logs ;
  - le repli gardait les limites nominales alors que chaque instance comptait seule : avec N instances, la limite effective était N fois trop permissive ;
  - la production **sans** Upstash, c'est-à-dire la situation actuelle, avait le même défaut en permanence ;
  - le magasin mémoire pouvait grossir sans plafond.
- **Solution** :
  - **disjoncteur** de 30 s : après un échec, Upstash n'est plus interrogé, sans latence ajoutée, avec une alerte par fenêtre ;
  - **mode dégradé** avec des limites plus strictes : connexion **3** / 5 min au lieu de 5, contact **2** / h au lieu de 3. Il s'applique pendant une panne et **en permanence en production sans Upstash**. Les limites nominales sont inchangées quand Upstash fonctionne ;
  - option **`RATE_LIMIT_FAIL_CLOSED=login[,contact]`** : refus net pendant une panne. Elle est désactivée par défaut car elle bloquerait aussi ta connexion ;
  - magasin mémoire plafonné à **10 000** compteurs, avec éviction des plus anciens.
- **Fichiers modifiés** : `src/lib/rate-limit/{limiter,types,memory-store}.ts`, `src/lib/rate-limit/limiter.test.ts`, `src/server/rate-limit.ts`, `src/lib/env.ts` (variable `RATE_LIMIT_FAIL_CLOSED` validée), `.env.example`, `src/server/actions/contact.actions.test.ts` (mock).
- **Tests** : 8 nouveaux tests (limite dégradée pendant une panne, limite nominale stockage sain, `primaryDegraded`, disjoncteur fermé puis rouvert, retour du stockage, `failClosed`, plafond mémoire), plus le test existant adapté (une seule alerte au lieu d'une par requête).
- **Test réel** : `next start` en production sans Upstash. Pour une même IP, les tentatives sont refusées dès la 4ᵉ (`credentials` ×3 puis `rate_limited`), une autre IP se connecte normalement, et l'avertissement « mode dégradé permanent » apparaît **une seule fois** dans les logs.
- **Effet à connaître** : tant qu'Upstash n'est pas configuré, **la production passera à 3 tentatives de connexion par 5 minutes** (et 2 messages de contact par heure) dès le déploiement de cette branche. C'est voulu.

#### P2-04 — `db:seed` pouvait écraser tes données

- **Constat** : l'en-tête du script l'admettait (« les modifications faites depuis /admin… sont écrasées »), et l'analyse a montré pire :
  - profil : `upsert`, donc bio, titre, SEO et disponibilité réécrits ;
  - projets : `upsert` par slug, donc tous les champs réécrits, et fonctionnalités, défis, métriques et technologies **supprimés puis recréés**, ce qui efface aussi leurs traductions ;
  - expériences : réécrites, missions supprimées puis recréées ;
  - catégories, technologies, compétences, liens sociaux, qualités, langues, formations, réalisations, services et statistiques : réécrits, **ordre du glisser-déposer compris** ;
  - seuls le compte admin et la Roadmap étaient déjà en création seule.
- **Correction de ma recommandation** : dans la phase 1, j'avais présenté `npm run db:seed` sur Neon comme « facultatif, pour reprendre la roadmap ». **C'était une erreur** : exécuté à l'époque, il aurait écrasé ton contenu de production. Cette recommandation est retirée, et le script dédié du § P2-05 la remplace.
- **Solution** :
  - un helper unique `ensure()` : une ligne absente est créée, une ligne présente est **laissée intacte** (y compris ses collections enfants, son ordre et ses traductions) ;
  - la réécriture n'a lieu que sur demande explicite, `SEED_OVERWRITE=true` ;
  - **garde** : `SEED_OVERWRITE` est refusé sur une base qui n'est pas locale, sauf `SEED_ALLOW_REMOTE=true`. Le refus a lieu avant toute connexion ;
  - le script affiche l'hôte visé, le mode, et le bilan (créées, laissées intactes, réécrites) ;
  - la CI, qui amorce une base vide, garde le même résultat.
- **Fichier modifié** : `prisma/seed.ts`.
- **Test réel** :
  - modifications simulées comme si elles venaient de l'admin : titre du profil, titre d'un projet, une fonctionnalité, l'ordre d'une technologie, une traduction EN ;
  - `npm run db:seed` : « créées 0 · laissées intactes 130 · réécrites 0 » ;
  - **empreinte MD5 identique avant et après** (profil, projets, fonctionnalités, défis, technologies, traductions, missions) ;
  - garde : `SEED_OVERWRITE=true` vers un hôte `*.neon.tech` → refus immédiat.

#### P2-05 — Script d'import de la Roadmap seule

- **`npm run db:import-roadmap`** (`prisma/import-roadmap.ts`) :
  - **simulation par défaut** : aucune écriture, un tableau indique ce qui serait créé ;
  - `npm run db:import-roadmap -- --apply` pour importer ;
  - n'écrit **que** dans `roadmap_projects` et `roadmap_stages`, ne crée que les projets absents (clé stable) et ne modifie jamais un projet présent ;
  - affiche l'hôte et la base visés, vérifie que la migration est appliquée, et sinon s'arrête avec le code de sortie 1 sans rien écrire.
- `prisma/seed-roadmap.ts` accepte désormais `dryRun` et renvoie un rapport. Il est partagé avec `db:seed`.
- **Fichiers** : `prisma/import-roadmap.ts` (créé), `prisma/seed-roadmap.ts`, `package.json` (script ajouté, lockfile inchangé).
- **Tests réels** (5 scénarios) :
  1. simulation sur une base complète : « déjà présent — intact » ×5 ;
  2. après suppression d'un projet : simulation « à créer », **rien écrit** (4 projets en base) ;
  3. `--apply` : projet recréé avec les statuts d'origine (9 terminées, 1 en cours) ;
  4. relance de `--apply` : aucun changement ;
  5. table absente : message explicite, code de sortie 1.
- Dans tous les cas, **les autres tables sont restées inchangées** (empreinte MD5).

### Phase 1 (rappel)

| ID | Problème | Solution | Preuve |
|---|---|---|---|
| FIX-01 | `.git/index` supprimé | `git read-tree HEAD` (le disque n'est pas touché) | `fsck` OK, 226 fichiers identiques à HEAD |
| FIX-02 | 4 fichiers absents | restauration ciblée depuis HEAD ; cache Turbopack corrompu purgé | build OK |
| FIX-03 | compteurs par instance ; **endpoint Auth.js direct sans limite** | limite dans `authorize()`, Upstash REST (Lua atomique), clés HMAC | blocage à la 6ᵉ tentative en réel (nominal) |
| FIX-04 | aucun RBAC ; rôle figé 8 h | matrice `src/lib/auth/permissions.ts`, gardes serveur partout, rôle relu en base | 17 appels directs d'actions conformes |
| FIX-05 | aucune notification | Resend via `after()`, après l'écriture en base, contenu échappé, idempotence | 18 tests |
| FIX-06 | Roadmap en dur | tables `roadmap_*` (migration additive), `/admin/roadmap`, repli sur la configuration | CRUD, cache FR/EN/AR, build sans table |
| FIX-07 | README obsolète | réécrit (22 sections) | — |
| extra | icônes 404 ; redirection ouverte `/\` | `src/proxy.ts` ; `safeInternalPath()` | 200 `image/png` ; 11 tests |

Le détail de la phase 1 figure dans les messages des commits `bbfd341` à `03df1a2` et dans le README (§ 10 à 16). La version de phase 1 de ce rapport n'avait jamais été commitée : elle est remplacée par celle-ci.

---

## 4. Résultats des tests

### 4.1 Commandes exécutées (état final, branche `fix/stabilization`)

| Commande | Baseline | Final |
|---|---|---|
| `npx prisma validate` | OK | OK |
| `npm run lint` | 0 / 0 | **0 erreur, 0 warning** |
| `npx next typegen` | OK | OK |
| `npm run typecheck` | OK | **OK** |
| `npm run test:coverage` | 164/164 (15 fichiers) | **286/286 (24 fichiers), 0 échec** |
| Couverture (`src/lib`, `src/config`) | — | instructions 68,7 % · branches 56,7 % · lignes 70,0 % ; `rate-limit` 92,9 %, `email` 97,4 %, `roadmap` 100 % |
| `npm run build` (base isolée) | OK | **OK, 0 warning** |
| Vérification par commit (10 commits de code) | — | **10/10 verts** (§ 3, P2-01) |

### 4.2 Tests d'intégration réels de la phase 2

| Vérification | Résultat |
|---|---|
| Routes publiques FR/EN/AR, 404, `robots`, `sitemap`, manifeste, icônes | conformes |
| Login en production sans Upstash (mode dégradé) | refus dès la 4ᵉ tentative, une seule alerte dans les logs |
| RBAC (anonyme, EDITOR, ADMIN, élévation) | conforme, aucune régression |
| Traductions après enregistrement d'un projet | conservées et affichées sur `/en` ; nettoyées pour la ligne supprimée |
| `db:seed` sur une base déjà remplie et modifiée | 130 lignes intactes, empreinte identique |
| `SEED_OVERWRITE` vers un hôte distant | refusé avant connexion |
| `db:import-roadmap` (5 scénarios) | conforme ; autres tables inchangées |

### 4.3 Avertissements connus

- **Vitest sous Windows** : depuis un chemin `c:\` en minuscule (terminal VS Code), Vitest échoue sur tous les fichiers. Depuis `C:\`, tout passe. Documenté dans le README.
- `npm ci` : avertissement npm 11 sur les scripts d'installation non approuvés (sans impact).

### 4.4 Validations non exécutées

Elles demandent un navigateur, absent de cette session, ou des services externes :
- interactions client : thème, terminal, palette, animations, glisser-déposer, panneaux de la Roadmap ;
- responsive ;
- formulaire de contact soumis depuis l'interface (la logique est couverte par un test d'intégration) ;
- téléchargement du CV ;
- Cloudinary, Resend et Upstash réels.

---

## 5. Modifications de la base de données

- **Schéma** : uniquement l'ajout, en phase 1, de `RoadmapStageStatus`, `RoadmapProject`, `RoadmapStage` et de la relation inverse sur `Project`. **La phase 2 n'a modifié ni le schéma ni les migrations.**
- **Migrations créées** : `20261128151643_add_project_roadmap` (additive).
- **Migrations appliquées** : uniquement sur le cluster isolé. **Neon : rien appliqué, rien écrit.**
- **Conservation des données** : vérifiée par empreintes MD5 lors de la migration, du seed et de l'import de la Roadmap.

---

## 6. Configuration externe restante

| Sujet | Action | Coût |
|---|---|---|
| **Neon** | Relire la migration, puis `npm run db:deploy`. Ensuite `npm run db:import-roadmap` (simulation), puis `-- --apply`. **Ne pas utiliser `db:seed` pour la Roadmap.** Une branche Neon de sauvegarde avant migration est recommandée | — |
| **Upstash** | console.upstash.com → Create Database → onglet REST → `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` dans Vercel. Sans Upstash, la production reste en mode dégradé (3 tentatives / 5 min) | Offre gratuite suffisante |
| **Resend** | Clé API, domaine vérifié (DNS SPF et DKIM), puis `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL` | Offre gratuite suffisante |
| **Vercel** | Ajouter les variables facultatives ci-dessus, et éventuellement `RATE_LIMIT_FAIL_CLOSED` | — |

---

## 7. État Git final

- **Branche active** : `fix/stabilization`.
- **HEAD** : `31a5dcd7d2cce5be5ff27b8c1c8a358199d24a40`, plus le commit de documentation qui suit ce rapport.
- **`main`** : inchangé (`8c1f460`).
- **Commits** : 10 commits de code et 1 de documentation, tous **locaux**. Au total depuis `main` : 65 fichiers, +3 778 / −386 lignes.
- **Index et working tree** : propres après le commit de documentation. Aucun fichier non suivi hors `.gitignore`.
- **Secrets** : aucun dans les changements (scan de motifs) ; `.env` ignoré.
- **Push ou déploiement** : **aucun**.
- **Artefacts temporaires** : le worktree de vérification a été supprimé (jonction `node_modules` retirée d'abord, `node_modules` vérifié intact). Le cluster PostgreSQL de test est arrêté ; ses données restent dans le scratchpad de la session.
- **Sauvegarde d'avant intervention** : `C:\Users\user\Desktop\portfolio-hamza-backup-20261128.tar.gz` (contient `.env` : ne pas la partager).

---

## 8. Décisions nécessitant ta validation

1. **Push et PR** : pousser `fix/stabilization` et ouvrir une PR vers `main`, pour que la CI GitHub valide. *Recommandation* : oui. Aucun push n'a été fait.
2. **Migration Neon et import de la Roadmap** : voir § 6. *Recommandation* : avant de fusionner dans `main`, ou juste après. Le repli rend l'ordre indifférent.
3. **Données « University Management »** : les étapes sont reprises telles qu'elles sont dans le code d'origine, où elles étaient marquées « à confirmer » (5 terminées, 1 en cours). *Recommandation* : les vérifier dans `/admin/roadmap` après l'import.
4. **Mode dégradé en production** : à partir de ce déploiement, la limite est de 3 tentatives par 5 minutes tant qu'Upstash n'est pas configuré. *Options* : configurer Upstash (recommandé, gratuit) ou accepter ce mode dégradé.
5. **`RATE_LIMIT_FAIL_CLOSED=login`** : plus sûr pendant une panne d'Upstash, mais il te bloque aussi. *Recommandation* : ne pas l'activer pour un portfolio à administrateur unique.
6. **Suppression de `ROADMAP_PROJECTS`** (données statiques) : seulement après validation de la Roadmap en production.
7. **Empreinte IP des messages** (`ipHash`, un SHA-256 sans sel) : passer à un HMAC. *Recommandation* : oui, dans une itération suivante.
8. **Limite par compte** contre le brute-force distribué : optionnelle, avec une limite large.
9. **Bouton « Supprimer » de la médiathèque pour EDITOR** : à masquer lors d'une itération sur l'interface (le serveur refuse déjà).
10. **Ordre public des étapes** de la Roadmap : garder l'ordre fixe du cycle de vie (recommandé).

Les décisions de la phase 1 sur les commits, le bug des traductions et le seed sont **traitées**.

---

## 9. Conclusion

### READY WITH CONDITIONS

**Preuves** :
- 10 commits atomiques, **tous verts isolément** ;
- 286/286 tests, lint et typecheck propres, build de production sans warning ;
- correctifs critiques **démontrés sur un serveur réel** : brute-force bloqué, mode dégradé effectif, RBAC conforme, traductions conservées, seed non destructif, import de la Roadmap isolé ;
- aucune donnée existante altérée, aucune action sur Neon, aucun push.

**Conditions** :
1. Pousser la branche et laisser la CI valider la PR (ton accord est requis).
2. Faire une passe visuelle en navigateur (§ 4.4).
3. Appliquer la migration et importer la Roadmap sur Neon avec le nouveau script, puis confirmer les données « University ».
4. Configurer Upstash, pour revenir aux limites nominales partagées, et Resend, pour les notifications.
