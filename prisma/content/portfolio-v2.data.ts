/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  PORTFOLIO V2 — CONTENU DÉCLARATIF (source de vérité de la mise à jour)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Appliqué par `prisma/content-v2.ts` (`npm run db:content-v2`), en
 * simulation par défaut. Règles suivies :
 *
 *  • Toute modification d'un champ EXISTANT porte `from` (valeur attendue) et
 *    `to` (valeur cible). Si la base contient autre chose que `from` ou `to`
 *    — par exemple une édition faite depuis /admin — le champ est signalé en
 *    CONFLIT et n'est pas écrit.
 *  • Rien n'est inventé : aucune date, aucun lien, aucune métrique, aucune
 *    technologie ni fonctionnalité non confirmée. Les fonctionnalités PRÉVUES
 *    sont décrites dans le texte comme prévues, jamais créées en tant que
 *    « fonctionnalités » (qui se lisent comme réalisées).
 *  • Les projets retirés sont DÉPUBLIÉS (réversible), jamais supprimés.
 *  • Les nouvelles technologies sont créées MASQUÉES : elles apparaissent sur
 *    leurs projets, mais ni dans la section Technologies ni dans le compteur
 *    « Technologies maîtrisées ».
 */

// ───────────────────────────────────────────────────────────────────────────
//  Types
// ───────────────────────────────────────────────────────────────────────────

/**
 * `alsoFrom` : autres valeurs d'origine légitimes (ex. production pas encore
 * passée par une étape intermédiaire de ce script). Toute autre valeur reste
 * un CONFLIT.
 */
export type Change<T = unknown> = { from: T; to: T; alsoFrom?: T[] };

export type FeatureDef = { title: string; description?: string | null; iconKey?: string | null };
export type MetricDef = { label: string; value: string; unit?: string | null; iconKey?: string | null };

export type NewProject = {
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  status: "COMPLETED" | "IN_PROGRESS" | "MAINTAINED" | "ARCHIVED";
  categorySlug: string;
  role: string | null;
  context: string | null;
  client: string | null;
  teamSize: number | null;
  demoUrl: string | null;
  repoUrl: string | null;
  overview: string | null;
  architecture: string | null;
  results: string | null;
  featured: boolean;
  published: boolean;
  order: number;
  technologies: string[];
  features: FeatureDef[];
  metrics: MetricDef[];
};

export type ProjectUpdate = {
  slug: string;
  changes: Partial<Record<"title" | "subtitle" | "summary" | "status" | "overview" | "problem" | "solution" | "architecture" | "results" | "featured" | "published" | "order", Change>>;
  addTechnologies?: string[];
  /**
   * Remplace la liste ORDONNÉE des technologies liées (slugs), sous garde :
   * appliqué seulement si la liste actuelle vaut encore `from`. Seuls les
   * liens projet ↔ technologie changent ; aucune technologie n'est supprimée.
   */
  setTechnologies?: Change<string[]>;
  addFeatures?: FeatureDef[];
  addMetrics?: MetricDef[];
};

/** Champs traduisibles par entité (cf. src/lib/i18n/content-registry.ts). */
export type TranslationRef =
  | { entity: "project"; slug: string }
  | { entity: "projectFeature"; slug: string; title: string }
  | { entity: "projectMetric"; slug: string; label: string }
  | { entity: "education"; school: string; degree: string }
  | { entity: "experience"; company: string; role: string }
  | { entity: "experienceHighlight"; company: string; role: string; text: string }
  | { entity: "profile" }
  | { entity: "statCard"; source: string }
  | { entity: "certification"; name: string; issuer: string };

export type TranslationDef = {
  ref: TranslationRef;
  en: Record<string, string>;
  ar: Record<string, string>;
};

// ───────────────────────────────────────────────────────────────────────────
//  Catégories et technologies (créées si absentes, jamais modifiées)
// ───────────────────────────────────────────────────────────────────────────

export const NEW_CATEGORIES = [
  { kind: "PROJECT" as const, slug: "mobile", name: "Application Mobile", iconKey: "Smartphone" },
];

/** Créées MASQUÉES (`visible: false`) : voir l'en-tête. */
export const NEW_TECHNOLOGIES: { slug: string; name: string; category: string }[] = [
  { slug: "typescript", name: "TypeScript", category: "languages" },
  { slug: "kotlin", name: "Kotlin", category: "languages" },
  { slug: "android", name: "Android", category: "other" },
  { slug: "nestjs", name: "NestJS", category: "backend" },
  { slug: "tailwind-css", name: "Tailwind CSS", category: "frontend" },
  { slug: "radix-ui", name: "Radix UI", category: "frontend" },
  { slug: "motion", name: "Motion", category: "frontend" },
  { slug: "prisma", name: "Prisma", category: "databases" },
  { slug: "authjs", name: "Auth.js", category: "security-api" },
  { slug: "argon2id", name: "Argon2id", category: "security-api" },
  { slug: "zod", name: "Zod", category: "tools" },
  { slug: "vitest", name: "Vitest", category: "tools" },
  { slug: "github-actions", name: "GitHub Actions", category: "devops" },
  { slug: "vercel", name: "Vercel", category: "devops" },
  { slug: "neon", name: "Neon", category: "databases" },
  { slug: "cloudinary", name: "Cloudinary", category: "tools" },
  { slug: "upstash-redis", name: "Upstash Redis", category: "databases" },
  { slug: "resend", name: "Resend", category: "tools" },
  { slug: "jquery", name: "jQuery", category: "frontend" },
  { slug: "owl-carousel", name: "Owl Carousel", category: "frontend" },
  { slug: "aos", name: "AOS", category: "frontend" },
  { slug: "animate-css", name: "Animate.css", category: "frontend" },
  { slug: "remixicon", name: "RemixIcon", category: "frontend" },
  { slug: "font-awesome", name: "Font Awesome", category: "frontend" },
  { slug: "google-maps", name: "Google Maps", category: "other" },
  // Release candidate — stack confirmée de Parking Management RFID (masquées :
  // stack d'un projet d'équipe, pas des compétences personnelles déclarées).
  { slug: "najm-api", name: "Najm API", category: "backend" },
  { slug: "opencv", name: "OpenCV", category: "other" },
  { slug: "mqtt", name: "MQTT", category: "other" },
];

// ───────────────────────────────────────────────────────────────────────────
//  Projets — ordre cible (les 3 premiers sont mis en avant)
// ───────────────────────────────────────────────────────────────────────────
//   0 parking-management-rfid            ★
//   1 convention-management-casa-…        ★
//   2 protectassistance                   ★  (nouveau)
//   3 cabinet-medical                     (V1 & V2)
//   4 portfolio-personnel                 (nouveau)
//   5 refonte-abs-competence
//   6 barbrly                             (nouveau, en cours)
//   7 harfty                              (nouveau, en cours)
//   8 pipeline-devops-cabinet-medical-v2  (nouveau, PRÉVU → brouillon non publié)
//   9–11 retirés : todo-list-avancee, devops-cicd-chatbot, annuaire-telephonique

export const FEATURED_ORDER = [
  "parking-management-rfid",
  "convention-management-casa-prestations",
  "protectassistance",
] as const;

export const NEW_PROJECTS: NewProject[] = [
  {
    slug: "protectassistance",
    title: "ProtectAssistance",
    subtitle: "Application mobile de sécurité et d'assistance — V1 terminée",
    summary:
      "Application mobile Android de sécurité et d'assistance, développée en équipe lors de mon stage chez ALVON DIGITAL GROUP. La première version (V1) est terminée.",
    // « V1 terminée » : le statut porte sur la V1 seule — précisé dans le texte.
    status: "COMPLETED",
    categorySlug: "mobile",
    role: "Développeur Full Stack",
    context: "Stage — ALVON DIGITAL GROUP",
    client: "ALVON DIGITAL GROUP",
    teamSize: null,
    demoUrl: null,
    repoUrl: null,
    overview:
      "ProtectAssistance est une application mobile de sécurité et d'assistance, développée pour Android en Kotlin.\n\n" +
      "J'ai participé à son développement en tant que développeur Full Stack, au sein de l'équipe technique d'ALVON DIGITAL GROUP, pendant un stage de deux mois. Le travail s'est fait en équipe, de l'implémentation des fonctionnalités de la V1 jusqu'aux activités de validation.\n\n" +
      "La première version (V1) est terminée. Ce statut concerne la V1 uniquement et ne préjuge pas des évolutions ultérieures de l'application.",
    architecture: null,
    results: null,
    featured: true,
    published: true,
    order: 2,
    technologies: ["kotlin", "android"],
    features: [],
    metrics: [],
  },
  {
    slug: "portfolio-personnel",
    title: "Portfolio personnel — V1 & V2",
    subtitle: "Portfolio Full Stack avec CMS personnalisé — V1 opérationnelle, V2 en évolution",
    summary:
      "Portfolio Full Stack trilingue (FR / EN / AR) doté d'un CMS personnalisé : projets, expériences, formations, certifications et médias sont administrables depuis un back-office sécurisé. V1 opérationnelle, V2 en évolution.",
    status: "MAINTAINED",
    categorySlug: "web",
    role: "Développeur Full Stack",
    context: "Projet personnel",
    client: null,
    teamSize: null,
    demoUrl: "https://portfolio-six-weld-42.vercel.app",
    // Dépôt vérifié PUBLIC (gh repo view + accès anonyme HTTP 200) le 05/12/2026.
    repoUrl: "https://github.com/devhamza2005/portfolio",
    overview:
      "**V1 — portfolio Full Stack opérationnel**\n\n" +
      "Un site public et un CMS personnalisé : tout le contenu — projets, expériences, formations, certifications et médias — est stocké en base et administrable sans modifier le code. Le site est disponible en français, en anglais et en arabe (mise en page RTL), en mode clair ou sombre, et propose un Developer Terminal interactif, une Command Palette, un Engineering Lab, un Architecture Lab, des études de cas et des statistiques GitHub.\n\n" +
      "**Évolution et stabilisation — V2 en évolution**\n\n" +
      "Une phase de stabilisation a renforcé la sécurité et la fiabilité : authentification sécurisée, rôles ADMIN et EDITOR (RBAC), limitation de débit distribuée avec Upstash Redis, notifications email avec Resend, Roadmap dynamique, gestion des médias avec Cloudinary, préservation des traductions et sécurisation des migrations et des imports. À l'issue de cette phase, 286 tests automatisés étaient au vert, exécutés par GitHub Actions avant chaque déploiement sur Vercel.",
    architecture:
      "**Frontend** — Next.js (App Router, Server Components), React, TypeScript, Tailwind CSS, Radix UI et Motion.\n\n" +
      "**Backend** — Server Actions Next.js, Prisma et PostgreSQL hébergé sur Neon ; Auth.js avec mots de passe Argon2id ; validation Zod partagée entre formulaires et serveur.\n\n" +
      "**Services** — Cloudinary (médias), Upstash Redis (limitation de débit), Resend (emails).\n\n" +
      "**Qualité et livraison** — tests Vitest, intégration continue GitHub Actions, déploiement Vercel.",
    results: null,
    featured: false,
    published: true,
    order: 4,
    technologies: [
      "nextjs", "react", "typescript", "tailwind-css", "radix-ui", "motion", "prisma", "postgresql", "authjs",
      "argon2id", "zod", "vitest", "github-actions", "vercel", "neon", "cloudinary", "upstash-redis", "resend",
    ],
    features: [
      { title: "Site public et CMS personnalisé", description: "Tout le contenu est administrable depuis un back-office.", iconKey: "LayoutDashboard" },
      { title: "Contenu dynamique", description: "Projets, expériences, formations, certifications et médias gérés en base.", iconKey: "Database" },
      { title: "Internationalisation FR / EN / AR", description: "Mise en page RTL pour l'arabe.", iconKey: "Languages" },
      { title: "Mode clair et sombre", description: null, iconKey: "SunMoon" },
      { title: "Developer Terminal interactif", description: null, iconKey: "SquareTerminal" },
      { title: "Command Palette", description: null, iconKey: "Command" },
      { title: "Engineering Lab", description: null, iconKey: "FlaskConical" },
      { title: "Architecture Lab", description: null, iconKey: "Network" },
      { title: "Études de cas", description: null, iconKey: "BookOpen" },
      { title: "GitHub Stats", description: null, iconKey: "Activity" },
      { title: "Authentification sécurisée", description: "Auth.js et mots de passe Argon2id.", iconKey: "KeyRound" },
      { title: "Rôles ADMIN et EDITOR (RBAC)", description: "Permissions vérifiées côté serveur.", iconKey: "ShieldCheck" },
      { title: "Limitation de débit distribuée", description: "Upstash Redis.", iconKey: "Gauge" },
      { title: "Notifications email", description: "Resend.", iconKey: "Mail" },
      { title: "Roadmap dynamique", description: "Administrable depuis le back-office.", iconKey: "Route" },
      { title: "Gestion des médias", description: "Cloudinary.", iconKey: "Images" },
      { title: "Préservation des traductions", description: null, iconKey: "Languages" },
      { title: "Migrations et imports sécurisés", description: null, iconKey: "DatabaseBackup" },
      { title: "Intégration et déploiement continus", description: "GitHub Actions et Vercel.", iconKey: "Rocket" },
      { title: "Base PostgreSQL hébergée sur Neon", description: null, iconKey: "Server" },
    ],
    metrics: [
      { label: "Tests automatisés réussis (stabilisation)", value: "286", unit: null, iconKey: "FlaskConical" },
      { label: "Langues", value: "3", unit: null, iconKey: "Languages" },
    ],
  },
  {
    slug: "barbrly",
    title: "Barbrly",
    subtitle: "Application mobile SaaS pour salons de coiffure — en cours de développement",
    summary:
      "Application mobile SaaS destinée aux salons de coiffure et à leurs clients, pour digitaliser la gestion des files d'attente et améliorer l'expérience client. Projet collaboratif en cours de développement.",
    status: "IN_PROGRESS",
    categorySlug: "mobile",
    role: "Chef de projet, Tech Lead et Développeur Full Stack",
    context: "Projet collaboratif",
    client: null,
    teamSize: null,
    demoUrl: null,
    repoUrl: null,
    overview:
      "Barbrly est une application mobile SaaS pour les salons de coiffure et leurs clients. Son objectif : digitaliser la gestion des files d'attente et améliorer l'expérience des clients. Sur ce projet collaboratif, j'occupe les rôles de chef de projet, de Tech Lead et de développeur Full Stack.\n\n" +
      "**Fonctionnalités prévues ou en cours de développement**\n\n" +
      "• Gestion des salons et des barbiers\n• Gestion des files d'attente\n• Tickets numériques\n• Estimation du temps d'attente\n• Identification des clients par téléphone\n• Accès au salon par QR Code\n• Gestion des abonnements\n• Suivi de la file d'attente\n\n" +
      "Le projet est en cours de développement : ces fonctionnalités ne sont pas toutes terminées.",
    architecture: null,
    results: null,
    featured: false,
    published: true,
    order: 6,
    technologies: [],
    features: [],
    metrics: [],
  },
  {
    slug: "harfty",
    title: "Harfty",
    subtitle: "Application mobile et web — stage chez Zullad, en cours",
    summary:
      "Application mobile et web que je développe seul en tant que développeur Full Stack, dans le cadre d'un stage à distance chez Zullad. Projet en cours de développement.",
    status: "IN_PROGRESS",
    categorySlug: "web",
    role: "Développeur Full Stack",
    context: "Stage à distance — Zullad",
    client: "Zullad",
    teamSize: 1,
    demoUrl: null,
    repoUrl: null,
    overview:
      "Harfty est une application mobile et web que je développe individuellement, dans le cadre d'un stage de six mois effectué à distance chez Zullad, en tant que développeur Full Stack.\n\n" +
      "Côté web, le projet s'appuie sur Next.js, NestJS et TypeScript. Le projet est en cours de développement.",
    architecture: null,
    results: null,
    featured: false,
    published: true,
    order: 7,
    technologies: ["nextjs", "nestjs", "typescript"],
    features: [],
    metrics: [],
  },
  {
    slug: "pipeline-devops-cabinet-medical-v2",
    title: "Pipeline CI/CD — Cabinet Médical V2",
    subtitle: "Projet DevOps prévu, distinct du développement Full Stack de la V2",
    summary:
      "Projet DevOps prévu : concevoir et mettre en place la chaîne d'intégration et de déploiement continus de Cabinet Médical V2. Les outils du pipeline ne sont pas encore arrêtés.",
    // L'énumération ProjectStatus n'a pas de valeur « prévu » : le projet reste
    // un BROUILLON non publié (published: false) — voir le rapport.
    status: "IN_PROGRESS",
    categorySlug: "devops",
    role: null,
    context: "Projet DevOps",
    client: null,
    teamSize: null,
    demoUrl: null,
    repoUrl: null,
    overview:
      "Ce projet DevOps est distinct du développement Full Stack de Cabinet Médical V2 : il porte sur la chaîne qui construira, contrôlera et déploiera l'application. Il est au stade de la planification ; aucune implémentation n'est encore confirmée.\n\n" +
      "**Objectifs techniques envisagés**\n\n" +
      "• Automatisation des builds\n• Automatisation des tests\n• Contrôle de la qualité du code\n• Intégration continue\n• Conteneurisation\n• Gestion des environnements\n• Automatisation du déploiement\n\n" +
      "Les outils définitifs du pipeline restent à choisir.",
    architecture: null,
    results: null,
    featured: false,
    published: false,
    order: 8,
    technologies: [],
    features: [],
    metrics: [],
  },
];

const CABINET_OVERVIEW_V1 =
  "Application desktop développée en binôme, destinée au personnel d'un cabinet médical. L'interface JavaFX privilégie la rapidité de saisie, contrainte principale d'un usage en accueil de cabinet.";
const CABINET_PROBLEM_V1 =
  "Un cabinet a besoin d'un accès immédiat au dossier d'un patient et à son historique, sans dépendre d'une connexion internet.";
const CABINET_SOLUTION_V1 =
  "Une application native s'appuyant sur une base MySQL locale, structurée en MVC : gestion des patients, des rendez-vous et des dossiers médicaux dans un outil unique.";

const ABS_RESULTS_V1 = "Projet **sélectionné parmi les trois premiers** de la compétition.";

// ── Parking Management RFID — stack confirmée (release candidate) ─────────
const PARKING_SUBTITLE = "Gestion de parking intelligente — RFID, vision par ordinateur et IoT";
const PARKING_SUMMARY =
  "Système de gestion de parking qui réunit développement web, vision par ordinateur, électronique et communication IoT : identification par badge RFID, détection des véhicules avec OpenCV et données des capteurs relayées en temps réel vers une interface Next.js via MQTT.";
const PARKING_OVERVIEW =
  "Projet mené en équipe de cinq, associant développement logiciel et matériel réel. Le système identifie les véhicules à l'entrée via un badge RFID, autorise ou refuse l'accès, détecte et suit la position des véhicules en temps réel grâce à la vision par ordinateur, et tient à jour l'état d'occupation du parking dans une interface web.";
const PARKING_SOLUTION =
  "Chaque véhicule autorisé est associé à un badge RFID. À la lecture du badge, le système vérifie les droits, déclenche l'ouverture et met à jour le compteur de places. " +
  "La détection et le suivi de la position des véhicules reposent sur un module Python utilisant OpenCV. Une passerelle MQTT (MQTT Bridge) assure la communication entre les composants électroniques et l'interface web, qui reçoit les données des capteurs en temps réel. " +
  "Le projet a été développé en Scrum, avec des démonstrations régulières.";
const PARKING_ARCHITECTURE =
  "**Interface web** — Next.js : tableau de bord de supervision du parking.\n\n" +
  "**Backend** — Najm API : framework backend interne utilisé par le chef de projet, comparable dans son rôle à NestJS (organisation en contrôleurs, services et dépôts).\n\n" +
  "**Vision par ordinateur** — Python et OpenCV : détection et suivi en temps réel de la position des véhicules.\n\n" +
  "**Communication IoT** — MQTT Bridge : relie les composants électroniques à l'interface web, abonnée aux données des capteurs.\n\n" +
  "**Identification** — badges RFID pour le contrôle des accès.";

export const PROJECT_UPDATES: ProjectUpdate[] = [
  {
    slug: "parking-management-rfid",
    changes: {
      order: { from: 1, to: 0 },
      featured: { from: false, to: true },
      // Release candidate — stack confirmée par le propriétaire (06/12/2026) et
      // vérifiée dans le code source local (Next.js, najm-api, MQTT). Java et
      // MySQL, jamais confirmés, sont retirés ; aucun moteur de base de
      // données, modèle d'IA, matériel ou chiffre n'est ajouté.
      subtitle: { from: "Gestion de parking par badge RFID", to: PARKING_SUBTITLE },
      summary: {
        from: "Système de gestion de parking bâti sur la technologie RFID, avec matériel réel : identification des véhicules par badge, contrôle des accès et suivi des places.",
        to: PARKING_SUMMARY,
      },
      overview: {
        from: "Projet mené en équipe de cinq, associant développement logiciel et matériel RFID réel. Le système identifie les véhicules à l'entrée via un badge, autorise ou refuse l'accès, et tient à jour l'état d'occupation du parking.",
        to: PARKING_OVERVIEW,
      },
      solution: {
        from: "Chaque véhicule autorisé est associé à un badge RFID. À la lecture du badge, le système vérifie les droits, déclenche l'ouverture et met à jour le compteur de places. Le projet a été développé en Scrum, avec des démonstrations régulières.",
        to: PARKING_SOLUTION,
      },
      architecture: { from: null, to: PARKING_ARCHITECTURE },
    },
    setTechnologies: {
      from: ["rfid", "agile-scrum", "java", "mysql"],
      to: ["nextjs", "najm-api", "python", "opencv", "mqtt", "rfid", "agile-scrum"],
    },
    addFeatures: [
      {
        title: "Détection et suivi des véhicules",
        description: "Vision par ordinateur avec Python et OpenCV : la position des véhicules est suivie en temps réel.",
        iconKey: "ScanEye",
      },
      {
        title: "Passerelle MQTT",
        description: "Les données des composants électroniques remontent en temps réel jusqu'à l'interface web.",
        iconKey: "RadioTower",
      },
    ],
  },
  {
    slug: "convention-management-casa-prestations",
    changes: { order: { from: 0, to: 1 } },
  },
  {
    slug: "cabinet-medical",
    changes: {
      title: { from: "Cabinet Médical", to: "Cabinet Médical — V1 & V2" },
      subtitle: {
        from: "Application desktop de gestion de cabinet",
        to: "V1 desktop terminée · V2 web pour cabinet dentaire en cours de développement",
      },
      summary: {
        from: "Application de bureau pour la gestion d'un cabinet médical : dossiers patients, planification des rendez-vous et suivi des consultations.",
        to: "Application de gestion de cabinet médical. La V1, application de bureau, est terminée ; la V2, une application web de gestion de cabinet médical dentaire, est en cours de développement avec Next.js, Spring Boot et PostgreSQL.",
      },
      status: { from: "COMPLETED", to: "IN_PROGRESS" },
      overview: {
        from: CABINET_OVERVIEW_V1,
        to:
          "**V1 — application de bureau (terminée)**\n\n" +
          CABINET_OVERVIEW_V1 +
          "\n\n**V2 — application web pour cabinet dentaire (en cours de développement)**\n\n" +
          "La V2 reprend le projet sous la forme d'une application web de gestion de cabinet médical dentaire. Elle s'appuie sur Next.js, React et TypeScript pour le frontend, Spring Boot (Java) pour le backend et PostgreSQL pour les données ; le code source est géré avec Git et GitHub.\n\n" +
          "Les fonctionnalités présentées sur cette page sont celles de la V1 ; celles de la V2 sont en cours de réalisation.",
      },
      problem: { from: CABINET_PROBLEM_V1, to: "**V1** — " + CABINET_PROBLEM_V1 },
      solution: { from: CABINET_SOLUTION_V1, to: "**V1** — " + CABINET_SOLUTION_V1 },
      order: { from: 2, to: 3 },
    },
    // Technologies V1 (Java, JavaFX, MySQL, MVC) conservées ; ajout de la stack V2.
    addTechnologies: ["nextjs", "react", "typescript", "spring-boot", "java", "postgresql", "git", "github"],
  },
  {
    slug: "refonte-abs-competence",
    changes: {
      title: { from: "Refonte du site ABS Compétence", to: "Refonte du site ABS Compétences" },
      subtitle: {
        from: "Projet de compétition académique",
        to: "Site vitrine multipage pour un cabinet de conseil et de formation",
      },
      summary: {
        from: "Refonte complète du site web d'ABS Compétence, réalisée dans le cadre d'une compétition académique — projet sélectionné parmi les trois premiers.",
        to: "Refonte du site vitrine multipage d'ABS Compétences, cabinet de conseil et de formation : site statique et responsive en HTML, CSS et JavaScript, réalisé dans le cadre d'une compétition académique — projet sélectionné parmi les trois premiers.",
      },
      overview: {
        from: "Compétition académique consistant à repenser entièrement le site d'ABS Compétence : structure de l'information, identité visuelle et expérience de navigation.",
        to:
          "Compétition académique consistant à repenser entièrement le site vitrine d'ABS Compétences, un cabinet de conseil et de formation : structure de l'information, identité visuelle et expérience de navigation.\n\n" +
          "Le site présente le cabinet et ses services — conseil, formation, stratégie et audit — sur plusieurs pages, avec un design responsive, une navigation mobile, des carrousels et des animations au défilement.",
      },
      architecture: {
        from: null,
        to:
          "Site statique, sans backend ni base de données : 9 pages HTML, 9 feuilles CSS, 8 scripts JavaScript (JavaScript Vanilla et jQuery), 27 images et 1 vidéo.\n\n" +
          "Bibliothèques front-end : Owl Carousel (carrousels), AOS et Animate.css (animations), RemixIcon et Font Awesome (icônes). Carte Google Maps intégrée par iframe. Le consentement aux cookies est mémorisé avec localStorage.",
      },
      results: {
        from: ABS_RESULTS_V1,
        to:
          ABS_RESULTS_V1 +
          "\n\n**Limites actuelles**\n\n" +
          "• Le formulaire de contact n'est pas opérationnel.\n• Une page Services est encore vide.\n• Le sélecteur de langue n'effectue pas de véritable traduction.\n• Des optimisations de performance, de SEO et d'accessibilité restent à réaliser.\n• Le site n'est pas confirmé comme prêt pour la production.",
      },
      order: { from: 6, to: 5 },
      // Release candidate : un prototype statique de compétition, aux limites
      // affichées, n'est pas présenté comme « Terminé » (lu comme prêt pour la
      // production). « Archivé » : projet clos, non poursuivi. Réversible dans /admin.
      status: { from: "COMPLETED", to: "ARCHIVED" },
    },
    addTechnologies: ["jquery", "owl-carousel", "aos", "animate-css", "remixicon", "font-awesome", "google-maps"],
    addFeatures: [
      { title: "Présentation du cabinet", description: null, iconKey: "Building2" },
      { title: "Présentation des services", description: "Conseil, formation, stratégie et audit.", iconKey: "Briefcase" },
      { title: "Design responsive", description: null, iconKey: "Smartphone" },
      { title: "Navigation mobile", description: null, iconKey: "Menu" },
      { title: "Carrousels", description: "Owl Carousel.", iconKey: "GalleryHorizontal" },
      { title: "Animations au défilement", description: "AOS et Animate.css.", iconKey: "Sparkles" },
      { title: "Consentement aux cookies", description: "Choix mémorisé avec localStorage.", iconKey: "Cookie" },
      { title: "Lecteur vidéo", description: null, iconKey: "CirclePlay" },
    ],
    addMetrics: [
      { label: "Pages HTML", value: "9", unit: null, iconKey: "FileCode" },
      { label: "Feuilles CSS", value: "9", unit: null, iconKey: "FileCode" },
      { label: "Scripts JavaScript", value: "8", unit: null, iconKey: "FileCode" },
      { label: "Images", value: "27", unit: null, iconKey: "Images" },
      { label: "Vidéo", value: "1", unit: null, iconKey: "Video" },
    ],
  },
  // ── Retirés : dépubliés (réversible), jamais supprimés ────────────────────
  {
    slug: "todo-list-avancee",
    changes: { published: { from: true, to: false }, order: { from: 3, to: 9 } },
  },
  {
    slug: "devops-cicd-chatbot",
    changes: { published: { from: true, to: false }, order: { from: 4, to: 10 } },
  },
  {
    slug: "annuaire-telephonique",
    changes: { published: { from: true, to: false }, order: { from: 5, to: 11 } },
  },
];

export const RETIRED_PROJECTS = ["todo-list-avancee", "devops-cicd-chatbot", "annuaire-telephonique"] as const;

// ───────────────────────────────────────────────────────────────────────────
//  Roadmap
// ───────────────────────────────────────────────────────────────────────────

/**
 * Les entrées dont les 10 étapes sont « terminées » par simple DÉDUCTION du
 * statut global sont masquées. `onlyIfAllCompleted` : si l'avancement a été
 * modifié depuis l'import (confirmé dans /admin), l'entrée n'est PAS touchée.
 */
export const ROADMAP_CHANGES: {
  key: string;
  visible?: Change<boolean>;
  onlyIfAllCompleted?: boolean;
  name?: Change<string>;
  /** Technologies affichées par l'entrée (liste ordonnée), sous garde. */
  techs?: Change<string[]>;
  linkProjectSlug?: string;
}[] = [
  { key: "university", visible: { from: true, to: false } },
  { key: "conventions", visible: { from: true, to: false }, onlyIfAllCompleted: true },
  {
    key: "parking",
    visible: { from: true, to: false },
    onlyIfAllCompleted: true,
    // Release candidate : Tkinter et MySQL n'ont jamais été confirmés.
    techs: {
      from: ["Python", "RFID", "Tkinter", "MySQL"],
      to: ["Next.js", "Najm API", "Python", "OpenCV", "MQTT", "RFID"],
    },
  },
  {
    key: "cabinet",
    visible: { from: true, to: false },
    onlyIfAllCompleted: true,
    // Release candidate : l'entrée décrit désormais la version EN COURS (V2).
    name: { from: "Cabinet Medical", alsoFrom: ["Cabinet Médical — V1 & V2"], to: "Cabinet Médical V2" },
    techs: {
      from: ["Java", "MySQL", "JavaFX"],
      to: ["Next.js", "React", "TypeScript", "Spring Boot", "PostgreSQL"],
    },
  },
  { key: "portfolio", linkProjectSlug: "portfolio-personnel" },
];

/**
 * ═══ Avancement RÉEL, étape par étape (release candidate, 06/12/2026) ═══
 *
 * Sources (lecture seule, aucune modification des dépôts) : branches, pull
 * requests fusionnées, releases et documentation des dépôts privés
 * devhamza2005/barbrly, devhamza2005/Harfty et devhamza2005/cabinet-medical-v2.
 * Le nombre de commits ou de fichiers n'est jamais utilisé comme mesure.
 *
 *  • COMPLETED   : livrable constaté (PR fusionnée, document présent) ;
 *  • IN_PROGRESS : travail constaté et toujours en cours ;
 *  • NOT_STARTED : rien de constaté — y compris quand l'étape a PEUT-ÊTRE été
 *    faite hors dépôt (à confirmer par le propriétaire dans /admin/roadmap).
 *
 * Garde : la liste COMPLÈTE des étapes actuelles doit valoir `from` (`"none"`
 * = aucune étape) ; sinon CONFLIT et rien n'est écrit pour cette entrée.
 * Aucun pourcentage n'est saisi : le site affiche un statut déduit des étapes.
 */
export type DbStageStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED";
export type StagePlan = Record<
  "idea" | "spec" | "uml" | "architecture" | "database" | "development" | "tests" | "cicd" | "deployment" | "maintenance",
  DbStageStatus
>;

const ALL_COMPLETED: StagePlan = {
  idea: "COMPLETED", spec: "COMPLETED", uml: "COMPLETED", architecture: "COMPLETED", database: "COMPLETED",
  development: "COMPLETED", tests: "COMPLETED", cicd: "COMPLETED", deployment: "COMPLETED", maintenance: "COMPLETED",
};

export const ROADMAP_STAGE_PLANS: {
  key: string;
  /**
   * `alsoFrom` : plans antérieurs de ce script, déjà appliqués en local, que
   * la décision du propriétaire remplace. Toute autre valeur reste un CONFLIT.
   */
  stages: { from: StagePlan | "none"; alsoFrom?: StagePlan[]; to: StagePlan };
  visible?: Change<boolean>;
  /** Étapes fixées par confirmation explicite du propriétaire (06/12/2026). */
  ownerConfirmed?: Partial<Record<keyof StagePlan, DbStageStatus>>;
  evidence: Partial<Record<keyof StagePlan, string>>;
}[] = [
  {
    key: "barbrly",
    stages: {
      from: "none",
      alsoFrom: [{
        idea: "COMPLETED", spec: "COMPLETED", uml: "NOT_STARTED", architecture: "COMPLETED", database: "IN_PROGRESS",
        development: "IN_PROGRESS", tests: "IN_PROGRESS", cicd: "IN_PROGRESS", deployment: "NOT_STARTED", maintenance: "NOT_STARTED",
      }],
      to: {
        idea: "COMPLETED", spec: "COMPLETED", uml: "COMPLETED", architecture: "COMPLETED", database: "IN_PROGRESS",
        development: "IN_PROGRESS", tests: "IN_PROGRESS", cicd: "IN_PROGRESS", deployment: "NOT_STARTED", maintenance: "NOT_STARTED",
      },
    },
    visible: { from: false, to: true },
    ownerConfirmed: { uml: "COMPLETED" },
    evidence: {
      idea: "docs/v1/01-prd.md",
      spec: "PR #2 et #3 (19/11/2026) : règles produit, contrats d'API, critères d'acceptation V1",
      architecture: "PR #1 (monorepo + CI), docs/v1/09-decision-log.md, 07-multi-tenant.md",
      database: "PR #4 (22/11/2026) : fondations Prisma/PostgreSQL multi-tenant ; modèles enrichis ensuite (#9, #10)",
      development: "PR #5–#10 fusionnées sur develop (dernière : 06/12/2026) ; PR #7 (auth mobile) ouverte",
      tests: "PR #5 : tests d'intégration PostgreSQL validés en CI",
      cicd: ".github/workflows/ci.yml (CI) ; aucune livraison continue constatée",
      deployment: "aucune release, aucune fusion sur main",
    },
  },
  {
    key: "harfty",
    stages: {
      from: "none",
      alsoFrom: [{
        idea: "COMPLETED", spec: "NOT_STARTED", uml: "NOT_STARTED", architecture: "COMPLETED", database: "IN_PROGRESS",
        development: "IN_PROGRESS", tests: "IN_PROGRESS", cicd: "IN_PROGRESS", deployment: "NOT_STARTED", maintenance: "NOT_STARTED",
      }],
      to: {
        idea: "COMPLETED", spec: "COMPLETED", uml: "COMPLETED", architecture: "COMPLETED", database: "IN_PROGRESS",
        development: "IN_PROGRESS", tests: "IN_PROGRESS", cicd: "IN_PROGRESS", deployment: "NOT_STARTED", maintenance: "NOT_STARTED",
      },
    },
    visible: { from: false, to: true },
    ownerConfirmed: { spec: "COMPLETED", uml: "COMPLETED" },
    evidence: {
      idea: "README : marketplace de services en cours de développement",
      architecture: "PR #7 (08/11/2026) : architecture documentée ; README (NestJS + Next.js)",
      database: "PR #4, #8–#11 (03→15/11/2026) : modèles Prisma V0",
      development: "PR #2–#11 fusionnées sur develop ; aucune fusion sur main",
      tests: "PR #7 : smoke test frontend ; scripts test / test:e2e côté backend",
      cicd: "PR #6 (05/11/2026) : contrôles qualité et CI",
      deployment: "aucune release",
    },
  },
  {
    key: "cabinet",
    // Les dix étapes « terminées » étaient DÉDUITES de la V1 ; l'entrée suit la V2.
    stages: {
      from: ALL_COMPLETED,
      alsoFrom: [{
        idea: "COMPLETED", spec: "NOT_STARTED", uml: "NOT_STARTED", architecture: "COMPLETED", database: "IN_PROGRESS",
        development: "IN_PROGRESS", tests: "NOT_STARTED", cicd: "NOT_STARTED", deployment: "NOT_STARTED", maintenance: "NOT_STARTED",
      }],
      to: {
        idea: "COMPLETED", spec: "COMPLETED", uml: "COMPLETED", architecture: "COMPLETED", database: "IN_PROGRESS",
        development: "IN_PROGRESS", tests: "IN_PROGRESS", cicd: "NOT_STARTED", deployment: "NOT_STARTED", maintenance: "NOT_STARTED",
      },
    },
    visible: { from: false, alsoFrom: [true], to: true },
    ownerConfirmed: { spec: "COMPLETED", uml: "COMPLETED", tests: "IN_PROGRESS" },
    evidence: {
      idea: "README « Cabinet Medical Dentaire V2 »",
      architecture: "commits du 30/11/2026 : backend Spring Boot et frontend Next.js séparés",
      database: "commit du 30/11/2026 : connexion PostgreSQL configurée",
      development: "commits du 01–02/12/2026 : gestion des patients, rendez-vous et calendrier",
      tests: "seul le test de démarrage Spring par défaut est présent",
      cicd: "aucun workflow",
      deployment: "aucune release",
    },
  },
];

/** Entrées créées MASQUÉES et SANS étapes : avancement à renseigner dans /admin/roadmap. */
export const ROADMAP_NEW: { key: string; name: string; projectSlug: string; techs: string[]; order: number }[] = [
  { key: "protectassistance", name: "ProtectAssistance", projectSlug: "protectassistance", techs: ["Kotlin", "Android"], order: 5 },
  { key: "barbrly", name: "Barbrly", projectSlug: "barbrly", techs: [], order: 6 },
  { key: "harfty", name: "Harfty", projectSlug: "harfty", techs: ["Next.js", "NestJS", "TypeScript"], order: 7 },
  { key: "devops-cabinet-v2", name: "Pipeline CI/CD — Cabinet Médical V2", projectSlug: "pipeline-devops-cabinet-medical-v2", techs: [], order: 8 },
];

// ───────────────────────────────────────────────────────────────────────────
//  Formation, profil, statistiques
// ───────────────────────────────────────────────────────────────────────────

export const NEW_EDUCATION = {
  school: "SUP2I",
  degree: "Cycle ingénieur en informatique — 4ème année",
  field: null,
  status: "ONGOING" as const,
  startDate: null,
  endDate: null,
  location: "Casablanca, Maroc",
  description: "Étudiant en quatrième année du cycle ingénieur en informatique à SUP2I.",
  order: 0,
};

/** Les formations existantes descendent d'un rang pour laisser la nouvelle en tête. */
export const EDUCATION_ORDER_SHIFT = [
  { schools: ["SUP2I / SUPEMIR"], degree: "Licence en Développement Web et Logiciel", order: { from: 0, to: 1 } },
  { schools: ["SUP2I", "SUP2I / SUPEMIR"], degree: "DEUG en Réseaux et Développement", order: { from: 1, to: 2 } },
  { schools: ["Baccalauréat", "Lycée Mohammed VI — Sidi Moumen"], degree: "Baccalauréat Sciences Physiques", order: { from: 2, to: 3 } },
];

const BIO_LONG_REST =
  " Mon projet de fin d'études — une plateforme de gestion intelligente des conventions et des coopérations réalisée pour Casa Prestations — m'a mené de l'analyse des besoins et de la modélisation UML jusqu'à la mise en production sous Docker, en passant par la sécurisation de l'API avec Spring Security et JWT.\n\nCe que j'aime dans ce métier, c'est la partie architecture : découper un domaine métier complexe en modules cohérents, choisir les bonnes abstractions, et livrer un produit que des utilisateurs réels vont manipuler tous les jours. Je travaille en Scrum, je documente ce que je construis, et je m'intéresse de près à l'automatisation du déploiement (Docker, Jenkins, Ansible, Terraform).";

/** Seule mise à jour du profil : la mention du cursus actuel (4ème année du cycle ingénieur). */
export const PROFILE_CHANGES: Record<string, Change<string>> = {
  bioLong: {
    from: "Je suis développeur Full Stack Java, formé au développement web et logiciel à SUP2I / SUPEMIR." + BIO_LONG_REST,
    to:
      "Je suis développeur Full Stack Java, formé au développement web et logiciel à SUP2I / SUPEMIR, et actuellement étudiant en quatrième année du cycle ingénieur en informatique à SUP2I." +
      BIO_LONG_REST,
  },
};

/** « Projets réalisés » compterait désormais des projets en cours : libellé rendu exact. */
export const STAT_CARD_CHANGES = [
  { source: "PROJECTS_COUNT", label: { from: "Projets réalisés", to: "Projets présentés" } },
];

// ───────────────────────────────────────────────────────────────────────────
//  Expériences — dates confirmées par Hamza Fanoune le 05/12/2026.
//  Ordre chronologique inverse : Zullad (28/09/2026, en cours),
//  ALVON (21/09/2026 → 23/11/2026), puis les expériences existantes.
// ───────────────────────────────────────────────────────────────────────────

export type ExperienceDef = {
  company: string;
  role: string;
  employmentType: "INTERNSHIP";
  workMode: "REMOTE" | "ONSITE" | "HYBRID" | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  description: string;
  highlights: string[];
  technologies: string[];
  order: number;
};

export const NEW_EXPERIENCES: ExperienceDef[] = [
  {
    company: "Zullad",
    role: "Stagiaire Développeur Full Stack",
    employmentType: "INTERNSHIP",
    workMode: "REMOTE",
    startDate: "2026-09-28", // confirmée
    endDate: null, // stage en cours (6 mois prévus) : fin ouverte
    current: true,
    description:
      "Développement Full Stack d'une application mobile et web nommée Harfty, dans le cadre d'un stage de six mois effectué à distance. Développement individuel.",
    highlights: [
      "Développement de l'application web.",
      "Développement de l'application mobile.",
      "Contribution à l'architecture technique du projet.",
      "Développement et intégration des différentes couches applicatives.",
      "Réalisation individuelle des tâches de développement.",
    ],
    technologies: ["nextjs", "nestjs", "typescript"],
    order: 0,
  },
  {
    company: "ALVON DIGITAL GROUP",
    role: "Stagiaire Développeur Full Stack",
    employmentType: "INTERNSHIP",
    workMode: null, // non communiqué — laissé vide
    startDate: "2026-09-21", // confirmée
    endDate: "2026-11-23", // confirmée (stage de 2 mois, terminé)
    current: false,
    description:
      "Participation, au sein d'une équipe de développement, au développement de la première version de ProtectAssistance, une application mobile de sécurité et d'assistance. Stage de deux mois.",
    highlights: [
      "Participation au développement de l'application ProtectAssistance.",
      "Contribution à l'implémentation des fonctionnalités de la V1.",
      "Collaboration avec l'équipe technique.",
      "Participation aux activités de développement et de validation de l'application.",
    ],
    technologies: [],
    order: 1,
  },
];

// ───────────────────────────────────────────────────────────────────────────
//  Certifications — confirmées par Hamza Fanoune le 05/12/2026 (justificatifs
//  PDF originaux en sa possession). Attestations de réussite de formations
//  Cisco Networking Academy : PAS la certification professionnelle CCNA.
//
//  • Aucun identifiant, aucune date d'expiration, aucun lien de vérification.
//  • Image et justificatif PDF laissés vides : ajoutés à la main dans /admin.
//  • Catégorie (Réseaux informatiques / Systèmes et administration Linux) :
//    le modèle Certification n'a pas de champ catégorie — non stockée, le
//    schéma Prisma n'est pas modifié (voir le rapport).
//  • Ordre : de la plus récente à la plus ancienne. Protection contre les
//    doublons : une certification existante (même nom et même organisme)
//    n'est jamais recréée ni modifiée.
// ───────────────────────────────────────────────────────────────────────────

export type CertificationDef = {
  name: string;
  issuer: string;
  issueDate: string;
  description: string;
  /** Information fournie, non stockée (pas de champ en base). */
  category: string;
  order: number;
};

export const CERTIFICATIONS: CertificationDef[] = [
  {
    name: "CCNA — Présentation des réseaux",
    issuer: "Cisco Networking Academy — SUPEMIR",
    issueDate: "2025-04-30",
    description:
      "Formation aux fondamentaux des réseaux informatiques, aux protocoles de communication et à l'adressage IP.",
    category: "Réseaux informatiques",
    order: 0,
  },
  {
    name: "CCNA — Commutation, routage et réseaux sans fil",
    issuer: "Cisco Networking Academy",
    issueDate: "2025-02-13",
    description:
      "Configuration des VLAN, du routage inter-VLAN, des réseaux sans fil, de STP, d'EtherChannel, du routage IPv4/IPv6 et de la sécurité des réseaux locaux.",
    category: "Réseaux informatiques",
    order: 1,
  },
  {
    name: "NDG Linux Unhatched",
    issuer: "Cisco Networking Academy — NDG",
    issueDate: "2023-12-14",
    description: "Formation d'introduction au système Linux et aux fondamentaux de la ligne de commande.",
    category: "Systèmes et administration Linux",
    order: 2,
  },
];

/** Les expériences existantes descendent de deux rangs (ordre chronologique inverse). */
export const EXPERIENCE_ORDER_SHIFT: { company: string; role: string; order: Change<number> }[] = [
  {
    company: "Casa Prestations — SDL de la Commune de Casablanca",
    role: "Développeur Full Stack — Projet de Fin d'Études",
    order: { from: 0, to: 2 },
  },
  { company: "Exxelia Maroc", role: "Stagiaire — Administration et Maintenance Informatique", order: { from: 1, to: 3 } },
];

// ───────────────────────────────────────────────────────────────────────────
//  Traductions EN / AR — créées si absentes ; une traduction existante
//  différente est signalée en CONFLIT, jamais écrasée.
// ───────────────────────────────────────────────────────────────────────────

const p = (slug: string): TranslationRef => ({ entity: "project", slug });
const f = (slug: string, title: string): TranslationRef => ({ entity: "projectFeature", slug, title });
const m = (slug: string, label: string): TranslationRef => ({ entity: "projectMetric", slug, label });

export const TRANSLATIONS: TranslationDef[] = [
  // ── ProtectAssistance ──────────────────────────────────────────────────
  {
    ref: p("protectassistance"),
    en: {
      title: "ProtectAssistance",
      subtitle: "Mobile safety and assistance app — V1 completed",
      summary:
        "Android mobile safety and assistance app, built as part of a team during my internship at ALVON DIGITAL GROUP. The first version (V1) is complete.",
      role: "Full Stack Developer",
      context: "Internship — ALVON DIGITAL GROUP",
      overview:
        "ProtectAssistance is a mobile safety and assistance app, built for Android in Kotlin.\n\n" +
        "I contributed to its development as a Full Stack Developer, within ALVON DIGITAL GROUP's technical team, during a two-month internship. The work was carried out as a team, from implementing the V1 features through to validation activities.\n\n" +
        "The first version (V1) is complete. This status applies to V1 only and says nothing about the app's future evolutions.",
    },
    ar: {
      title: "ProtectAssistance",
      subtitle: "تطبيق جوّال للسلامة والمساعدة — اكتمل الإصدار الأول",
      summary:
        "تطبيق Android للسلامة والمساعدة، طُوِّر ضمن فريق خلال تدريبي في ALVON DIGITAL GROUP. اكتمل الإصدار الأول (V1).",
      role: "مطوّر Full Stack",
      context: "تدريب — ALVON DIGITAL GROUP",
      overview:
        "‏ProtectAssistance تطبيق جوّال للسلامة والمساعدة، مطوَّر لنظام Android بلغة Kotlin.\n\n" +
        "شاركتُ في تطويره بصفتي مطوّر Full Stack ضمن الفريق التقني لـ ALVON DIGITAL GROUP، خلال تدريب مدته شهران. أُنجز العمل جماعيًا، من تنفيذ ميزات الإصدار الأول إلى أنشطة التحقق.\n\n" +
        "اكتمل الإصدار الأول (V1). يخص هذا الوضع الإصدار الأول وحده، ولا يحكم على التطويرات اللاحقة للتطبيق.",
    },
  },
  // ── Cabinet Médical V1 & V2 ────────────────────────────────────────────
  {
    ref: p("cabinet-medical"),
    en: {
      title: "Medical Practice — V1 & V2",
      subtitle: "Desktop V1 completed · Web V2 for a dental practice in development",
      summary:
        "Medical practice management application. V1, a desktop application, is complete; V2, a web application for managing a dental practice, is being developed with Next.js, Spring Boot and PostgreSQL.",
      role: "Developer — pair project",
      context: "Academic project",
      overview:
        "**V1 — desktop application (completed)**\n\n" +
        "Desktop application built in a pair for the staff of a medical practice. The JavaFX interface prioritises fast data entry, the main constraint of front-desk use.\n\n" +
        "**V2 — web application for a dental practice (in development)**\n\n" +
        "V2 takes the project forward as a web application for managing a dental practice. It relies on Next.js, React and TypeScript for the frontend, Spring Boot (Java) for the backend and PostgreSQL for data; the source code is managed with Git and GitHub.\n\n" +
        "The features shown on this page are those of V1; V2 features are still being built.",
      problem:
        "**V1** — A practice needs immediate access to a patient's record and history, without depending on an internet connection.",
      solution:
        "**V1** — A native application backed by a local MySQL database and structured in MVC: patients, appointments and medical records managed in a single tool.",
    },
    ar: {
      title: "عيادة طبية — الإصداران الأول والثاني",
      subtitle: "الإصدار الأول المكتبي مكتمل · الإصدار الثاني على الويب لعيادة أسنان قيد التطوير",
      summary:
        "تطبيق لإدارة عيادة طبية. اكتمل الإصدار الأول، وهو تطبيق مكتبي؛ أما الإصدار الثاني، وهو تطبيق ويب لإدارة عيادة طب الأسنان، فقيد التطوير باستخدام Next.js وSpring Boot وPostgreSQL.",
      role: "مطوّر — مشروع ثنائي",
      context: "مشروع أكاديمي",
      overview:
        "**الإصدار الأول — تطبيق مكتبي (مكتمل)**\n\n" +
        "تطبيق مكتبي طُوِّر ضمن ثنائي لفائدة طاقم عيادة طبية. تُعطي واجهة JavaFX الأولوية لسرعة الإدخال، وهو القيد الأساسي في الاستعمال عند مكتب الاستقبال.\n\n" +
        "**الإصدار الثاني — تطبيق ويب لعيادة أسنان (قيد التطوير)**\n\n" +
        "يواصل الإصدار الثاني المشروع في شكل تطبيق ويب لإدارة عيادة طب الأسنان. يعتمد على Next.js وReact وTypeScript في الواجهة الأمامية، وSpring Boot (Java) في الواجهة الخلفية، وPostgreSQL للبيانات؛ وتُدار الشيفرة المصدرية باستخدام Git وGitHub.\n\n" +
        "الميزات المعروضة في هذه الصفحة هي ميزات الإصدار الأول؛ أما ميزات الإصدار الثاني فما زالت قيد الإنجاز.",
      problem:
        "**الإصدار الأول** — تحتاج العيادة إلى وصول فوري إلى ملف المريض وتاريخه، دون الاعتماد على الاتصال بالإنترنت.",
      solution:
        "**الإصدار الأول** — تطبيق أصلي يعتمد على قاعدة بيانات MySQL محلية ومنظَّم وفق نمط MVC: إدارة المرضى والمواعيد والملفات الطبية في أداة واحدة.",
    },
  },
  { ref: f("cabinet-medical", "Gestion des patients"), en: { title: "Patient management" }, ar: { title: "إدارة المرضى" } },
  { ref: f("cabinet-medical", "Gestion des rendez-vous"), en: { title: "Appointment management" }, ar: { title: "إدارة المواعيد" } },
  { ref: f("cabinet-medical", "Dossiers médicaux"), en: { title: "Medical records" }, ar: { title: "الملفات الطبية" } },
  // ── ABS Compétences ────────────────────────────────────────────────────
  {
    ref: p("refonte-abs-competence"),
    en: {
      title: "ABS Compétences website redesign",
      subtitle: "Multi-page showcase website for a consulting and training firm",
      summary:
        "Redesign of the multi-page showcase website of ABS Compétences, a consulting and training firm: a static, responsive site in HTML, CSS and JavaScript, built for an academic competition — the project was selected among the top three.",
      context: "Academic competition",
      overview:
        "Academic competition to completely rethink the showcase website of ABS Compétences, a consulting and training firm: information structure, visual identity and browsing experience.\n\n" +
        "The site presents the firm and its services — consulting, training, strategy and audit — across several pages, with a responsive design, mobile navigation, carousels and scroll animations.",
      architecture:
        "Static site, with no backend or database: 9 HTML pages, 9 CSS stylesheets, 8 JavaScript files (vanilla JavaScript and jQuery), 27 images and 1 video.\n\n" +
        "Front-end libraries: Owl Carousel (carousels), AOS and Animate.css (animations), RemixIcon and Font Awesome (icons). A Google Maps map is embedded through an iframe. Cookie consent is stored with localStorage.",
      results:
        "Project **selected among the top three** of the competition.\n\n" +
        "**Current limitations**\n\n" +
        "• The contact form is not functional.\n• One Services page is still empty.\n• The language selector does not perform a real translation.\n• Performance, SEO and accessibility optimisations remain to be done.\n• The site is not confirmed as production-ready.",
    },
    ar: {
      title: "إعادة تصميم موقع ABS Compétences",
      subtitle: "موقع تعريفي متعدد الصفحات لمكتب استشارات وتكوين",
      summary:
        "إعادة تصميم الموقع التعريفي متعدد الصفحات لـ ABS Compétences، وهو مكتب استشارات وتكوين: موقع ثابت ومتجاوب بـ HTML وCSS وJavaScript، أُنجز في إطار مسابقة أكاديمية — واختير المشروع ضمن المراكز الثلاثة الأولى.",
      context: "مسابقة أكاديمية",
      overview:
        "مسابقة أكاديمية تهدف إلى إعادة التفكير كليًا في الموقع التعريفي لـ ABS Compétences، وهو مكتب استشارات وتكوين: بنية المعلومات والهوية البصرية وتجربة التصفح.\n\n" +
        "يقدّم الموقع المكتب وخدماته — الاستشارة والتكوين والاستراتيجية والتدقيق — عبر عدة صفحات، بتصميم متجاوب وتنقل مخصص للجوال وعروض دوّارة وحركات عند التمرير.",
      architecture:
        "موقع ثابت بلا واجهة خلفية ولا قاعدة بيانات: 9 صفحات HTML و9 أوراق أنماط CSS و8 ملفات JavaScript (JavaScript خالصة وjQuery) و27 صورة ومقطع فيديو واحد.\n\n" +
        "مكتبات الواجهة الأمامية: Owl Carousel (العروض الدوّارة)، وAOS وAnimate.css (الحركات)، وRemixIcon وFont Awesome (الأيقونات). خريطة Google Maps مدمجة عبر iframe. ويُحفظ قبول ملفات تعريف الارتباط باستخدام localStorage.",
      results:
        "اختير المشروع **ضمن المراكز الثلاثة الأولى** في المسابقة.\n\n" +
        "**الحدود الحالية**\n\n" +
        "• نموذج الاتصال غير مُفعَّل.\n• إحدى صفحات الخدمات ما زالت فارغة.\n• مُبدِّل اللغة لا يقدّم ترجمة فعلية.\n• ما زالت تحسينات الأداء وتحسين محركات البحث وإمكانية الوصول مطلوبة.\n• لم يُؤكَّد بعد أن الموقع جاهز للإنتاج.",
    },
  },
  { ref: f("refonte-abs-competence", "Présentation du cabinet"), en: { title: "Firm presentation" }, ar: { title: "تقديم المكتب" } },
  {
    ref: f("refonte-abs-competence", "Présentation des services"),
    en: { title: "Services presentation", description: "Consulting, training, strategy and audit." },
    ar: { title: "تقديم الخدمات", description: "الاستشارة والتكوين والاستراتيجية والتدقيق." },
  },
  { ref: f("refonte-abs-competence", "Design responsive"), en: { title: "Responsive design" }, ar: { title: "تصميم متجاوب" } },
  { ref: f("refonte-abs-competence", "Navigation mobile"), en: { title: "Mobile navigation" }, ar: { title: "تنقل مخصص للجوال" } },
  {
    ref: f("refonte-abs-competence", "Carrousels"),
    en: { title: "Carousels", description: "Owl Carousel." },
    ar: { title: "عروض دوّارة", description: "Owl Carousel." },
  },
  {
    ref: f("refonte-abs-competence", "Animations au défilement"),
    en: { title: "Scroll animations", description: "AOS and Animate.css." },
    ar: { title: "حركات عند التمرير", description: "AOS وAnimate.css." },
  },
  {
    ref: f("refonte-abs-competence", "Consentement aux cookies"),
    en: { title: "Cookie consent", description: "Choice stored with localStorage." },
    ar: { title: "قبول ملفات تعريف الارتباط", description: "يُحفظ الاختيار باستخدام localStorage." },
  },
  { ref: f("refonte-abs-competence", "Lecteur vidéo"), en: { title: "Video player" }, ar: { title: "مشغّل فيديو" } },
  { ref: m("refonte-abs-competence", "Classement"), en: { label: "Ranking" }, ar: { label: "الترتيب" } },
  { ref: m("refonte-abs-competence", "Pages HTML"), en: { label: "HTML pages" }, ar: { label: "صفحات HTML" } },
  { ref: m("refonte-abs-competence", "Feuilles CSS"), en: { label: "CSS stylesheets" }, ar: { label: "أوراق أنماط CSS" } },
  { ref: m("refonte-abs-competence", "Scripts JavaScript"), en: { label: "JavaScript files" }, ar: { label: "ملفات JavaScript" } },
  { ref: m("refonte-abs-competence", "Images"), en: { label: "Images" }, ar: { label: "صور" } },
  { ref: m("refonte-abs-competence", "Vidéo"), en: { label: "Video" }, ar: { label: "فيديو" } },
  // ── Portfolio personnel ────────────────────────────────────────────────
  {
    ref: p("portfolio-personnel"),
    en: {
      title: "Personal portfolio — V1 & V2",
      subtitle: "Full Stack portfolio with a custom CMS — V1 live, V2 evolving",
      summary:
        "Trilingual (FR / EN / AR) Full Stack portfolio with a custom CMS: projects, experience, education, certifications and media are managed from a secure back office. V1 live, V2 evolving.",
      role: "Full Stack Developer",
      context: "Personal project",
      overview:
        "**V1 — live Full Stack portfolio**\n\n" +
        "A public website and a custom CMS: all content — projects, experience, education, certifications and media — is stored in the database and managed without touching the code. The site is available in French, English and Arabic (RTL layout), in light or dark mode, and offers an interactive Developer Terminal, a Command Palette, an Engineering Lab, an Architecture Lab, case studies and GitHub statistics.\n\n" +
        "**Evolution and stabilisation — V2 evolving**\n\n" +
        "A stabilisation phase strengthened security and reliability: secure authentication, ADMIN and EDITOR roles (RBAC), distributed rate limiting with Upstash Redis, email notifications with Resend, a dynamic roadmap, media management with Cloudinary, translation preservation and safer migrations and imports. At the end of this phase, 286 automated tests were passing, run by GitHub Actions before every deployment to Vercel.",
      architecture:
        "**Frontend** — Next.js (App Router, Server Components), React, TypeScript, Tailwind CSS, Radix UI and Motion.\n\n" +
        "**Backend** — Next.js Server Actions, Prisma and PostgreSQL hosted on Neon; Auth.js with Argon2id passwords; Zod validation shared between forms and server.\n\n" +
        "**Services** — Cloudinary (media), Upstash Redis (rate limiting), Resend (emails).\n\n" +
        "**Quality and delivery** — Vitest tests, GitHub Actions continuous integration, Vercel deployment.",
    },
    ar: {
      title: "الموقع الشخصي — الإصداران الأول والثاني",
      subtitle: "موقع Full Stack بنظام إدارة محتوى مخصص — الإصدار الأول قيد التشغيل والثاني قيد التطوير",
      summary:
        "موقع شخصي Full Stack بثلاث لغات (الفرنسية والإنجليزية والعربية) مزوَّد بنظام إدارة محتوى مخصص: تُدار المشاريع والخبرات والتكوين والشهادات والوسائط من لوحة إدارة آمنة. الإصدار الأول قيد التشغيل، والإصدار الثاني قيد التطوير.",
      role: "مطوّر Full Stack",
      context: "مشروع شخصي",
      overview:
        "**الإصدار الأول — موقع Full Stack قيد التشغيل**\n\n" +
        "موقع عام ونظام إدارة محتوى مخصص: يُخزَّن كل المحتوى — المشاريع والخبرات والتكوين والشهادات والوسائط — في قاعدة البيانات ويُدار دون المساس بالشيفرة. الموقع متاح بالفرنسية والإنجليزية والعربية (بتخطيط من اليمين إلى اليسار)، بالوضع الفاتح أو الداكن، ويوفّر Developer Terminal تفاعليًا وCommand Palette وEngineering Lab وArchitecture Lab ودراسات حالة وإحصائيات GitHub.\n\n" +
        "**التطوير والتثبيت — الإصدار الثاني قيد التطوير**\n\n" +
        "عزّزت مرحلةُ تثبيتٍ الأمانَ والموثوقية: مصادقة آمنة، وأدوار ADMIN وEDITOR (RBAC)، وتحديد معدّل الطلبات الموزَّع عبر Upstash Redis، وإشعارات بالبريد الإلكتروني عبر Resend، وخارطة طريق ديناميكية، وإدارة الوسائط عبر Cloudinary، والحفاظ على الترجمات، وتأمين عمليات الترحيل والاستيراد. وفي نهاية هذه المرحلة، نجحت 286 اختبارًا آليًا تُشغَّل عبر GitHub Actions قبل كل نشر على Vercel.",
      architecture:
        "**الواجهة الأمامية** — Next.js (App Router وServer Components) وReact وTypeScript وTailwind CSS وRadix UI وMotion.\n\n" +
        "**الواجهة الخلفية** — Server Actions في Next.js، وPrisma وPostgreSQL المستضافة على Neon؛ وAuth.js مع كلمات مرور Argon2id؛ والتحقق عبر Zod المشترك بين النماذج والخادم.\n\n" +
        "**الخدمات** — Cloudinary (الوسائط)، وUpstash Redis (تحديد معدّل الطلبات)، وResend (البريد الإلكتروني).\n\n" +
        "**الجودة والتسليم** — اختبارات Vitest، والتكامل المستمر عبر GitHub Actions، والنشر على Vercel.",
    },
  },
  {
    ref: f("portfolio-personnel", "Site public et CMS personnalisé"),
    en: { title: "Public website and custom CMS", description: "All content is managed from a back office." },
    ar: { title: "موقع عام ونظام إدارة محتوى مخصص", description: "يُدار كل المحتوى من لوحة إدارة." },
  },
  {
    ref: f("portfolio-personnel", "Contenu dynamique"),
    en: { title: "Dynamic content", description: "Projects, experience, education, certifications and media stored in the database." },
    ar: { title: "محتوى ديناميكي", description: "تُخزَّن المشاريع والخبرات والتكوين والشهادات والوسائط في قاعدة البيانات." },
  },
  {
    ref: f("portfolio-personnel", "Internationalisation FR / EN / AR"),
    en: { title: "FR / EN / AR internationalisation", description: "RTL layout for Arabic." },
    ar: { title: "تعدد اللغات: الفرنسية والإنجليزية والعربية", description: "تخطيط من اليمين إلى اليسار للعربية." },
  },
  { ref: f("portfolio-personnel", "Mode clair et sombre"), en: { title: "Light and dark mode" }, ar: { title: "الوضع الفاتح والداكن" } },
  { ref: f("portfolio-personnel", "Developer Terminal interactif"), en: { title: "Interactive Developer Terminal" }, ar: { title: "Developer Terminal تفاعلي" } },
  { ref: f("portfolio-personnel", "Command Palette"), en: { title: "Command Palette" }, ar: { title: "Command Palette" } },
  { ref: f("portfolio-personnel", "Engineering Lab"), en: { title: "Engineering Lab" }, ar: { title: "Engineering Lab" } },
  { ref: f("portfolio-personnel", "Architecture Lab"), en: { title: "Architecture Lab" }, ar: { title: "Architecture Lab" } },
  { ref: f("portfolio-personnel", "Études de cas"), en: { title: "Case studies" }, ar: { title: "دراسات حالة" } },
  { ref: f("portfolio-personnel", "GitHub Stats"), en: { title: "GitHub Stats" }, ar: { title: "إحصائيات GitHub" } },
  {
    ref: f("portfolio-personnel", "Authentification sécurisée"),
    en: { title: "Secure authentication", description: "Auth.js and Argon2id passwords." },
    ar: { title: "مصادقة آمنة", description: "Auth.js وكلمات مرور Argon2id." },
  },
  {
    ref: f("portfolio-personnel", "Rôles ADMIN et EDITOR (RBAC)"),
    en: { title: "ADMIN and EDITOR roles (RBAC)", description: "Permissions checked on the server." },
    ar: { title: "أدوار ADMIN وEDITOR (RBAC)", description: "يُتحقَّق من الصلاحيات على الخادم." },
  },
  {
    ref: f("portfolio-personnel", "Limitation de débit distribuée"),
    en: { title: "Distributed rate limiting", description: "Upstash Redis." },
    ar: { title: "تحديد معدّل الطلبات الموزَّع", description: "Upstash Redis." },
  },
  {
    ref: f("portfolio-personnel", "Notifications email"),
    en: { title: "Email notifications", description: "Resend." },
    ar: { title: "إشعارات بالبريد الإلكتروني", description: "Resend." },
  },
  {
    ref: f("portfolio-personnel", "Roadmap dynamique"),
    en: { title: "Dynamic roadmap", description: "Managed from the back office." },
    ar: { title: "خارطة طريق ديناميكية", description: "تُدار من لوحة الإدارة." },
  },
  {
    ref: f("portfolio-personnel", "Gestion des médias"),
    en: { title: "Media management", description: "Cloudinary." },
    ar: { title: "إدارة الوسائط", description: "Cloudinary." },
  },
  { ref: f("portfolio-personnel", "Préservation des traductions"), en: { title: "Translation preservation" }, ar: { title: "الحفاظ على الترجمات" } },
  { ref: f("portfolio-personnel", "Migrations et imports sécurisés"), en: { title: "Safe migrations and imports" }, ar: { title: "ترحيل واستيراد آمنان" } },
  {
    ref: f("portfolio-personnel", "Intégration et déploiement continus"),
    en: { title: "Continuous integration and deployment", description: "GitHub Actions and Vercel." },
    ar: { title: "التكامل والنشر المستمران", description: "GitHub Actions وVercel." },
  },
  { ref: f("portfolio-personnel", "Base PostgreSQL hébergée sur Neon"), en: { title: "PostgreSQL database hosted on Neon" }, ar: { title: "قاعدة بيانات PostgreSQL مستضافة على Neon" } },
  { ref: m("portfolio-personnel", "Tests automatisés réussis (stabilisation)"), en: { label: "Automated tests passing (stabilisation)" }, ar: { label: "اختبارات آلية ناجحة (مرحلة التثبيت)" } },
  { ref: m("portfolio-personnel", "Langues"), en: { label: "Languages" }, ar: { label: "اللغات" } },
  // ── Barbrly ────────────────────────────────────────────────────────────
  {
    ref: p("barbrly"),
    en: {
      title: "Barbrly",
      subtitle: "SaaS mobile app for hair salons — in development",
      summary:
        "SaaS mobile app for hair salons and their customers, designed to digitise queue management and improve the customer experience. A collaborative project in development.",
      role: "Project Manager, Tech Lead and Full Stack Developer",
      context: "Collaborative project",
      overview:
        "Barbrly is a SaaS mobile app for hair salons and their customers. Its goal: digitise queue management and improve the customer experience. On this collaborative project, I act as project manager, Tech Lead and Full Stack Developer.\n\n" +
        "**Planned or in-development features**\n\n" +
        "• Salon and barber management\n• Queue management\n• Digital tickets\n• Waiting-time estimation\n• Customer identification by phone number\n• Salon access via QR code\n• Subscription management\n• Queue tracking\n\n" +
        "The project is in development: not all of these features are finished.",
    },
    ar: {
      title: "Barbrly",
      subtitle: "تطبيق جوّال SaaS لصالونات الحلاقة — قيد التطوير",
      summary:
        "تطبيق جوّال SaaS موجَّه لصالونات الحلاقة وزبائنها، لرقمنة تدبير طوابير الانتظار وتحسين تجربة الزبائن. مشروع تشاركي قيد التطوير.",
      role: "مدير المشروع وقائد تقني ومطوّر Full Stack",
      context: "مشروع تشاركي",
      overview:
        "‏Barbrly تطبيق جوّال SaaS لصالونات الحلاقة وزبائنها. هدفه رقمنة تدبير طوابير الانتظار وتحسين تجربة الزبائن. في هذا المشروع التشاركي، أتولّى أدوار مدير المشروع والقائد التقني ومطوّر Full Stack.\n\n" +
        "**ميزات مخطَّط لها أو قيد التطوير**\n\n" +
        "• إدارة الصالونات والحلاقين\n• إدارة طوابير الانتظار\n• تذاكر رقمية\n• تقدير مدة الانتظار\n• التعرّف على الزبائن برقم الهاتف\n• الدخول إلى الصالون عبر رمز QR\n• إدارة الاشتراكات\n• تتبّع طابور الانتظار\n\n" +
        "المشروع قيد التطوير: لم تكتمل كل هذه الميزات بعد.",
    },
  },
  // ── Harfty ─────────────────────────────────────────────────────────────
  {
    ref: p("harfty"),
    en: {
      title: "Harfty",
      subtitle: "Mobile and web application — internship at Zullad, in progress",
      summary:
        "Mobile and web application that I am developing on my own as a Full Stack Developer, during a remote internship at Zullad. Project in development.",
      role: "Full Stack Developer",
      context: "Remote internship — Zullad",
      overview:
        "Harfty is a mobile and web application that I am developing individually, during a six-month remote internship at Zullad, as a Full Stack Developer.\n\n" +
        "On the web side, the project relies on Next.js, NestJS and TypeScript. The project is in development.",
    },
    ar: {
      title: "Harfty",
      subtitle: "تطبيق جوّال وويب — تدريب لدى Zullad، قيد الإنجاز",
      summary:
        "تطبيق جوّال وويب أطوّره بمفردي بصفتي مطوّر Full Stack، في إطار تدريب عن بُعد لدى Zullad. المشروع قيد التطوير.",
      role: "مطوّر Full Stack",
      context: "تدريب عن بُعد — Zullad",
      overview:
        "‏Harfty تطبيق جوّال وويب أطوّره بشكل فردي، في إطار تدريب عن بُعد مدته ستة أشهر لدى Zullad، بصفتي مطوّر Full Stack.\n\n" +
        "على مستوى الويب، يعتمد المشروع على Next.js وNestJS وTypeScript. المشروع قيد التطوير.",
    },
  },
  // ── Pipeline DevOps Cabinet Médical V2 (brouillon) ─────────────────────
  {
    ref: p("pipeline-devops-cabinet-medical-v2"),
    en: {
      title: "CI/CD Pipeline — Medical Practice V2",
      subtitle: "Planned DevOps project, separate from the Full Stack development of V2",
      summary:
        "Planned DevOps project: design and set up the continuous integration and deployment pipeline for Medical Practice V2. The pipeline tools have not been chosen yet.",
      context: "DevOps project",
      overview:
        "This DevOps project is separate from the Full Stack development of Medical Practice V2: it covers the pipeline that will build, check and deploy the application. It is at the planning stage; no implementation has been confirmed yet.\n\n" +
        "**Planned technical objectives**\n\n" +
        "• Build automation\n• Test automation\n• Code quality checks\n• Continuous integration\n• Containerisation\n• Environment management\n• Deployment automation\n\n" +
        "The final pipeline tools are still to be chosen.",
    },
    ar: {
      title: "خط CI/CD — العيادة الطبية V2",
      subtitle: "مشروع DevOps مخطَّط له، مستقل عن تطوير Full Stack للإصدار الثاني",
      summary:
        "مشروع DevOps مخطَّط له: تصميم وإعداد خط التكامل والنشر المستمرين للإصدار الثاني من العيادة الطبية. لم تُحسم أدوات الخط بعد.",
      context: "مشروع DevOps",
      overview:
        "مشروع DevOps هذا مستقل عن تطوير Full Stack للإصدار الثاني من العيادة الطبية: يتعلق بالسلسلة التي ستبني التطبيق وتفحصه وتنشره. ما زال في مرحلة التخطيط، ولم يُؤكَّد أي تنفيذ بعد.\n\n" +
        "**الأهداف التقنية المتوخّاة**\n\n" +
        "• أتمتة البناء\n• أتمتة الاختبارات\n• مراقبة جودة الشيفرة\n• التكامل المستمر\n• الحاويات\n• إدارة البيئات\n• أتمتة النشر\n\n" +
        "لم تُحدَّد بعد الأدوات النهائية للخط.",
    },
  },
  // ── Formation, profil, statistiques ────────────────────────────────────
  {
    ref: { entity: "education", school: "SUP2I", degree: NEW_EDUCATION.degree },
    en: {
      degree: "Computer Science engineering cycle — 4th year",
      description: "Fourth-year student in the Computer Science engineering cycle at SUP2I.",
    },
    ar: {
      degree: "سلك المهندسين في المعلوميات — السنة الرابعة",
      description: "طالب في السنة الرابعة من سلك المهندسين في المعلوميات بـ SUP2I.",
    },
  },
  {
    ref: { entity: "profile" },
    en: {
      bioLong:
        "I am a Full Stack Java developer, trained in web and software development at SUP2I / SUPEMIR, and currently a fourth-year student in the Computer Science engineering cycle at SUP2I. My final-year project — a platform for the smart management of agreements and partnerships built for Casa Prestations — took me from requirements analysis and UML modelling to production deployment with Docker, including securing the API with Spring Security and JWT.\n\n" +
        "What I enjoy most in this job is architecture: breaking a complex business domain into coherent modules, choosing the right abstractions, and delivering a product that real users will handle every day. I work in Scrum, I document what I build, and I take a close interest in deployment automation (Docker, Jenkins, Ansible, Terraform).",
    },
    ar: {
      bioLong:
        "أنا مطوّر Full Stack Java، تكوّنتُ في تطوير الويب والبرمجيات بـ SUP2I / SUPEMIR، وأنا حاليًا طالب في السنة الرابعة من سلك المهندسين في المعلوميات بـ SUP2I. قادني مشروع نهاية الدراسة — منصة للتدبير الذكي للاتفاقيات والشراكات أنجزتُها لفائدة Casa Prestations — من تحليل الحاجيات والنمذجة بـ UML إلى النشر في بيئة الإنتاج عبر Docker، مرورًا بتأمين الواجهة البرمجية باستخدام Spring Security وJWT.\n\n" +
        "أكثر ما أحبه في هذه المهنة هو الهندسة المعمارية: تقسيم مجال عمل معقّد إلى وحدات متماسكة، واختيار التجريدات المناسبة، وتسليم منتج سيستعمله مستخدمون حقيقيون كل يوم. أعمل وفق منهجية Scrum، وأوثّق ما أبنيه، وأهتم كثيرًا بأتمتة النشر (Docker وJenkins وAnsible وTerraform).",
    },
  },
  {
    ref: { entity: "statCard", source: "PROJECTS_COUNT" },
    en: { label: "Projects showcased" },
    ar: { label: "مشاريع معروضة" },
  },
  // ── Certifications (textes fournis à l'identique) ──────────────────────
  {
    ref: { entity: "certification", name: "CCNA — Présentation des réseaux", issuer: "Cisco Networking Academy — SUPEMIR" },
    en: {
      name: "CCNA — Introduction to Networks",
      description: "Training in networking fundamentals, communication protocols and IP addressing.",
    },
    ar: {
      name: "CCNA — مقدمة في الشبكات",
      description: "تكوين في أساسيات شبكات الحاسوب وبروتوكولات الاتصال وعناوين IP.",
    },
  },
  {
    ref: { entity: "certification", name: "CCNA — Commutation, routage et réseaux sans fil", issuer: "Cisco Networking Academy" },
    en: {
      name: "CCNA — Switching, Routing, and Wireless Essentials",
      description:
        "Configuration of VLANs, inter-VLAN routing, wireless networks, STP, EtherChannel, IPv4/IPv6 routing and LAN security.",
    },
    ar: {
      name: "CCNA — أساسيات التحويل والتوجيه والشبكات اللاسلكية",
      description:
        "إعداد الشبكات المحلية الافتراضية والتوجيه بينها والشبكات اللاسلكية وبروتوكولات STP وEtherChannel وتوجيه IPv4 وIPv6 وتأمين الشبكات المحلية.",
    },
  },
  {
    // Titre identique dans les trois langues (fourni ainsi) : seule la description est traduite.
    ref: { entity: "certification", name: "NDG Linux Unhatched", issuer: "Cisco Networking Academy — NDG" },
    en: { description: "Introductory training in the Linux operating system and command-line fundamentals." },
    ar: { description: "تكوين تمهيدي في نظام التشغيل لينكس وأساسيات استخدام سطر الأوامر." },
  },
  // ── Expériences (appliquées seulement une fois les expériences créées) ─
  {
    ref: { entity: "experience", company: "Zullad", role: "Stagiaire Développeur Full Stack" },
    en: {
      role: "Full Stack Developer Intern",
      description:
        "Full Stack development of a mobile and web application named Harfty, during a six-month remote internship. Individual development.",
    },
    ar: {
      role: "متدرّب مطوّر Full Stack",
      description: "تطوير Full Stack لتطبيق جوّال وويب يُدعى Harfty، في إطار تدريب عن بُعد مدته ستة أشهر. تطوير فردي.",
    },
  },
  {
    ref: { entity: "experience", company: "ALVON DIGITAL GROUP", role: "Stagiaire Développeur Full Stack" },
    en: {
      role: "Full Stack Developer Intern",
      description:
        "Contributed, within a development team, to building the first version of ProtectAssistance, a mobile safety and assistance app. Two-month internship.",
    },
    ar: {
      role: "متدرّب مطوّر Full Stack",
      description:
        "المشاركة، ضمن فريق تطوير، في تطوير الإصدار الأول من ProtectAssistance، وهو تطبيق جوّال للسلامة والمساعدة. تدريب مدته شهران.",
    },
  },
  ...[
    ["Développement de l'application web.", "Developing the web application.", "تطوير تطبيق الويب."],
    ["Développement de l'application mobile.", "Developing the mobile application.", "تطوير تطبيق الجوّال."],
    ["Contribution à l'architecture technique du projet.", "Contributing to the project's technical architecture.", "المساهمة في الهندسة التقنية للمشروع."],
    ["Développement et intégration des différentes couches applicatives.", "Developing and integrating the various application layers.", "تطوير مختلف الطبقات البرمجية للتطبيق ودمجها."],
    ["Réalisation individuelle des tâches de développement.", "Carrying out the development tasks individually.", "إنجاز مهام التطوير بشكل فردي."],
  ].map(([text, en, ar]) => ({
    ref: { entity: "experienceHighlight" as const, company: "Zullad", role: "Stagiaire Développeur Full Stack", text: text! },
    en: { text: en! },
    ar: { text: ar! },
  })),
  ...[
    ["Participation au développement de l'application ProtectAssistance.", "Contributing to the development of the ProtectAssistance app.", "المشاركة في تطوير تطبيق ProtectAssistance."],
    ["Contribution à l'implémentation des fonctionnalités de la V1.", "Contributing to the implementation of the V1 features.", "المساهمة في تنفيذ ميزات الإصدار الأول."],
    ["Collaboration avec l'équipe technique.", "Collaborating with the technical team.", "التعاون مع الفريق التقني."],
    ["Participation aux activités de développement et de validation de l'application.", "Taking part in the app's development and validation activities.", "المشاركة في أنشطة تطوير التطبيق والتحقق منه."],
  ].map(([text, en, ar]) => ({
    ref: { entity: "experienceHighlight" as const, company: "ALVON DIGITAL GROUP", role: "Stagiaire Développeur Full Stack", text: text! },
    en: { text: en! },
    ar: { text: ar! },
  })),
  // ── Parking Management RFID — stack confirmée (release candidate) ────────
  {
    ref: p("parking-management-rfid"),
    en: {
      title: "Parking Management RFID",
      subtitle: "Smart parking management — RFID, computer vision and IoT",
      summary:
        "Parking management system bringing together web development, computer vision, electronics and IoT communication: RFID badge identification, vehicle detection with OpenCV and sensor data relayed in real time to a Next.js interface over MQTT.",
      role: "Developer — team of 5",
      context: "Academic project presented as a product",
      overview:
        "Team project of five, combining software development with real hardware. The system identifies vehicles at the entrance with an RFID badge, grants or denies access, detects and tracks vehicle positions in real time using computer vision, and keeps the parking occupancy up to date in a web interface.",
      problem:
        "Manual parking management offers neither fine-grained access control nor real-time visibility of available spaces.",
      solution:
        "Each authorised vehicle is linked to an RFID badge. When the badge is read, the system checks the rights, opens the barrier and updates the space counter. " +
        "Vehicle detection and position tracking rely on a Python module using OpenCV. An MQTT bridge handles communication between the electronic components and the web interface, which receives sensor data in real time. " +
        "The project was developed with Scrum, with regular demos.",
      architecture:
        "**Web interface** — Next.js: parking supervision dashboard.\n\n" +
        "**Backend** — Najm API: an in-house backend framework used by the project lead, similar in role to NestJS (controllers, services and repositories).\n\n" +
        "**Computer vision** — Python and OpenCV: real-time detection and tracking of vehicle positions.\n\n" +
        "**IoT communication** — MQTT Bridge: connects the electronic components to the web interface, which subscribes to sensor data.\n\n" +
        "**Identification** — RFID badges for access control.",
      results: "The system was presented as a product to companies, including **Capgemini**.",
    },
    ar: {
      title: "Parking Management RFID",
      subtitle: "إدارة ذكية لمواقف السيارات — RFID والرؤية الحاسوبية وإنترنت الأشياء",
      summary:
        "نظام لإدارة مواقف السيارات يجمع بين تطوير الويب والرؤية الحاسوبية والإلكترونيات والتواصل عبر إنترنت الأشياء: التعرّف عبر شارات RFID، ورصد المركبات باستخدام OpenCV، ونقل بيانات المستشعرات في الوقت الفعلي إلى واجهة Next.js عبر MQTT.",
      role: "مطوّر — فريق من 5 أشخاص",
      context: "مشروع أكاديمي قُدِّم كمنتج",
      overview:
        "مشروع أُنجز ضمن فريق من خمسة أشخاص، يجمع بين تطوير البرمجيات وعتاد حقيقي. يتعرّف النظام على المركبات عند المدخل عبر شارة RFID، ويسمح بالدخول أو يرفضه، ويرصد مواقع المركبات ويتتبّعها في الوقت الفعلي بفضل الرؤية الحاسوبية، ويُحدِّث حالة إشغال الموقف في واجهة ويب.",
      problem:
        "لا تتيح الإدارة اليدوية لموقف السيارات التحكم الدقيق في الدخول ولا معرفة الأماكن الشاغرة في الوقت الفعلي.",
      solution:
        "تُربط كل مركبة مرخَّص لها بشارة RFID. عند قراءة الشارة، يتحقق النظام من الصلاحيات ويفتح الحاجز ويُحدِّث عدّاد الأماكن. " +
        "يعتمد رصد المركبات وتتبّع مواقعها على وحدة Python تستخدم OpenCV. ويتولّى جسر MQTT التواصل بين المكوّنات الإلكترونية وواجهة الويب التي تتلقّى بيانات المستشعرات في الوقت الفعلي. " +
        "طُوِّر المشروع وفق منهجية Scrum مع عروض توضيحية منتظمة.",
      architecture:
        "**واجهة الويب** — Next.js: لوحة متابعة الموقف.\n\n" +
        "**الواجهة الخلفية** — Najm API: إطار عمل داخلي للواجهة الخلفية يستخدمه رئيس المشروع، يشبه في دوره NestJS (وحدات تحكّم وخدمات ومستودعات).\n\n" +
        "**الرؤية الحاسوبية** — Python وOpenCV: رصد مواقع المركبات وتتبّعها في الوقت الفعلي.\n\n" +
        "**التواصل عبر إنترنت الأشياء** — MQTT Bridge: يربط المكوّنات الإلكترونية بواجهة الويب المشتركة في بيانات المستشعرات.\n\n" +
        "**التعرّف** — شارات RFID للتحكم في الدخول.",
      results: "قُدِّم النظام كمنتج أمام شركات، من بينها **Capgemini**.",
    },
  },
  ...[
    ["Identification par badge RFID", "RFID badge identification", "التعرّف عبر شارة RFID"],
    ["Contrôle des accès", "Access control", "التحكم في الدخول"],
    ["Suivi des places en temps réel", "Real-time space tracking", "تتبّع الأماكن في الوقت الفعلي"],
    ["Intégration matérielle réelle", "Real hardware integration", "تكامل مع عتاد حقيقي"],
  ].map(([title, en, ar]) => ({ ref: f("parking-management-rfid", title!), en: { title: en! }, ar: { title: ar! } })),
  {
    ref: f("parking-management-rfid", "Détection et suivi des véhicules"),
    en: {
      title: "Vehicle detection and tracking",
      description: "Computer vision with Python and OpenCV: vehicle positions are tracked in real time.",
    },
    ar: {
      title: "رصد المركبات وتتبّعها",
      description: "رؤية حاسوبية باستخدام Python وOpenCV: تُتتبَّع مواقع المركبات في الوقت الفعلي.",
    },
  },
  {
    ref: f("parking-management-rfid", "Passerelle MQTT"),
    en: {
      title: "MQTT bridge",
      description: "Data from the electronic components reaches the web interface in real time.",
    },
    ar: {
      title: "جسر MQTT",
      description: "تصل بيانات المكوّنات الإلكترونية إلى واجهة الويب في الوقت الفعلي.",
    },
  },
  { ref: m("parking-management-rfid", "Membres de l'équipe"), en: { label: "Team members" }, ar: { label: "أعضاء الفريق" } },
  { ref: m("parking-management-rfid", "Méthode"), en: { label: "Method" }, ar: { label: "المنهجية" } },
];
