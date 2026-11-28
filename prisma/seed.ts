/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  AMORÇAGE DE LA BASE DE DONNÉES
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Lancement :  npm run db:seed
 *
 *  Le script est IDEMPOTENT et, par défaut, NON DESTRUCTIF :
 *    • une ligne absente est créée ;
 *    • une ligne déjà présente est LAISSÉE INTACTE — y compris ses
 *      collections enfants, son ordre et les traductions qui s'y rattachent.
 *      Les modifications faites depuis /admin ne sont jamais écrasées.
 *
 *  Réécriture explicite (contenu de référence imposé aux lignes existantes) :
 *    SEED_OVERWRITE=true npm run db:seed
 *  Refusée sur une base distante sans SEED_ALLOW_REMOTE=true en plus.
 *
 *  Pour ne reprendre QUE la roadmap : npm run db:import-roadmap.
 */

import "dotenv/config";

import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import {
  languagesData,
  profileData,
  projectCategoriesData,
  qualitiesData,
  skillsData,
  socialLinksData,
  techCategoriesData,
  technologiesData,
} from "./seed-data";
import {
  achievementsData,
  educationData,
  experiencesData,
  projectsData,
  servicesData,
  statCardsData,
} from "./seed-content";
import { seedRoadmap } from "./seed-roadmap";

const connectionString = process.env["DIRECT_DATABASE_URL"] || process.env["DATABASE_URL"];

if (!connectionString) {
  throw new Error("DATABASE_URL est absent. Copiez .env.example en .env avant de lancer le seed.");
}

// Le seed écrit séquentiellement : deux connexions suffisent largement, et
// un pool réduit évite de saturer la base (locale comme distante).
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 2, connectionTimeoutMillis: 20_000 }),
});

/**
 * Mode d'écriture. Par défaut : création seulement. La réécriture des lignes
 * existantes exige SEED_OVERWRITE=true (ou --overwrite), et sur une base qui
 * n'est pas locale, une seconde confirmation SEED_ALLOW_REMOTE=true.
 */
const OVERWRITE = process.env["SEED_OVERWRITE"] === "true" || process.argv.includes("--overwrite");
const ALLOW_REMOTE = process.env["SEED_ALLOW_REMOTE"] === "true";

function databaseHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "inconnu";
  }
}

const DB_HOST = databaseHost(connectionString);
const IS_LOCAL_DB = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(DB_HOST);

if (OVERWRITE && !IS_LOCAL_DB && !ALLOW_REMOTE) {
  throw new Error(
    `SEED_OVERWRITE refusé sur une base distante (${DB_HOST}) : il réécrirait le contenu ` +
      "édité depuis /admin. Ajoutez SEED_ALLOW_REMOTE=true si c'est vraiment voulu.",
  );
}

const tally = { created: 0, kept: 0, overwritten: 0 };

/** Paramètres Argon2id conformes aux recommandations OWASP. */
const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

const toDate = (value: string | null | undefined) => (value ? new Date(value) : null);

function step(message: string) {
  console.log(`  → ${message}`);
}

// ───────────────────────────────────────────────────────────────────────────

async function seedAdminUser() {
  const email = process.env["ADMIN_EMAIL"];
  const password = process.env["ADMIN_PASSWORD"];
  const name = process.env["ADMIN_NAME"] ?? "Administrateur";

  if (!email || !password) {
    console.warn(
      "  ⚠️  ADMIN_EMAIL ou ADMIN_PASSWORD absent — aucun compte administrateur créé.\n" +
        "     Renseignez ces variables dans .env puis relancez `npm run db:seed`.",
    );
    return;
  }

  const existing = await db.user.findUnique({ where: { email } });

  if (existing) {
    step(`Compte administrateur déjà présent (${email}) — mot de passe inchangé`);
    return;
  }

  await db.user.create({
    data: { email, name, role: "ADMIN", passwordHash: await hash(password, ARGON2_OPTIONS) },
  });
  step(`Compte administrateur créé : ${email}`);
}

/**
 * Écrit une ligne selon le mode d'amorçage.
 *
 *  • absente           → créée ;
 *  • présente (défaut) → LAISSÉE INTACTE — c'est le back-office qui fait foi ;
 *  • présente + SEED_OVERWRITE=true → réécrite avec le contenu de référence.
 */
async function ensure<T>(
  find: () => Promise<T | null>,
  create: () => Promise<T>,
  overwrite: (existing: T) => Promise<T>,
): Promise<{ status: "created" | "kept" | "overwritten"; record: T }> {
  const existing = await find();
  if (!existing) {
    tally.created += 1;
    return { status: "created", record: await create() };
  }
  if (OVERWRITE) {
    tally.overwritten += 1;
    return { status: "overwritten", record: await overwrite(existing) };
  }
  tally.kept += 1;
  return { status: "kept", record: existing };
}

async function seedCategories() {
  for (const [index, category] of techCategoriesData.entries()) {
    const where = { kind_slug: { kind: "TECH" as const, slug: category.slug } };
    await ensure(
      () => db.category.findUnique({ where }),
      () => db.category.create({ data: { kind: "TECH", ...category, order: index } }),
      () =>
        db.category.update({
          where,
          data: { name: category.name, iconKey: category.iconKey, color: category.color, order: index },
        }),
    );
  }

  for (const [index, category] of projectCategoriesData.entries()) {
    const where = { kind_slug: { kind: "PROJECT" as const, slug: category.slug } };
    await ensure(
      () => db.category.findUnique({ where }),
      () => db.category.create({ data: { kind: "PROJECT", ...category, order: index } }),
      () =>
        db.category.update({
          where,
          data: { name: category.name, iconKey: category.iconKey, order: index },
        }),
    );
  }

  step(`${techCategoriesData.length} catégories tech + ${projectCategoriesData.length} catégories projet`);
}

/** Retourne une table de correspondance slug → id pour un type de catégorie. */
async function categoryMap(kind: "TECH" | "PROJECT") {
  const rows = await db.category.findMany({ where: { kind }, select: { id: true, slug: true } });
  return new Map(rows.map((row) => [row.slug, row.id]));
}

async function seedTechnologies() {
  const categories = await categoryMap("TECH");

  for (const [index, tech] of technologiesData.entries()) {
    const payload = {
      name: tech.name,
      categoryId: categories.get(tech.category) ?? null,
      iconKey: tech.iconKey ?? null,
      color: tech.color ?? null,
      featured: tech.featured ?? false,
      order: index,
    };

    await ensure(
      () => db.technology.findUnique({ where: { slug: tech.slug } }),
      () => db.technology.create({ data: { slug: tech.slug, ...payload } }),
      () => db.technology.update({ where: { slug: tech.slug }, data: payload }),
    );
  }

  step(`${technologiesData.length} technologies`);
}

async function technologyMap() {
  const rows = await db.technology.findMany({ select: { id: true, slug: true } });
  return new Map(rows.map((row) => [row.slug, row.id]));
}

async function seedSkills() {
  const categories = await categoryMap("TECH");
  const technologies = await technologyMap();

  for (const [index, skill] of skillsData.entries()) {
    const payload = {
      categoryId: categories.get(skill.category) ?? null,
      technologyId: skill.technology ? (technologies.get(skill.technology) ?? null) : null,
      proficiency: skill.proficiency,
      highlighted: skill.highlighted ?? false,
      order: index,
    };

    // `name` n'est pas unique en base (deux compétences homonymes de catégories
    // différentes restent possibles) : on cherche donc la ligne existante.
    await ensure(
      () => db.skill.findFirst({ where: { name: skill.name } }),
      () => db.skill.create({ data: { name: skill.name, ...payload } }),
      (existing) => db.skill.update({ where: { id: existing.id }, data: payload }),
    );
  }

  step(`${skillsData.length} compétences`);
}

async function seedProfile() {
  const { availability, ...rest } = profileData;

  await ensure(
    () => db.profile.findUnique({ where: { id: "profile" } }),
    () => db.profile.create({ data: { id: "profile", ...rest, availability } }),
    () => db.profile.update({ where: { id: "profile" }, data: { ...rest, availability } }),
  );

  for (const [index, link] of socialLinksData.entries()) {
    const payload = {
      label: link.label,
      url: link.url,
      iconKey: link.iconKey,
      inHero: link.inHero,
      visible: link.visible ?? true,
      order: index,
    };
    await ensure(
      () => db.socialLink.findUnique({ where: { platform: link.platform } }),
      () => db.socialLink.create({ data: { platform: link.platform, ...payload } }),
      () => db.socialLink.update({ where: { platform: link.platform }, data: payload }),
    );
  }

  for (const [index, quality] of qualitiesData.entries()) {
    await ensure(
      () => db.quality.findFirst({ where: { label: quality.label } }),
      () => db.quality.create({ data: { ...quality, order: index } }),
      (existing) => db.quality.update({ where: { id: existing.id }, data: { ...quality, order: index } }),
    );
  }

  for (const [index, language] of languagesData.entries()) {
    await ensure(
      () => db.language.findFirst({ where: { name: language.name } }),
      () => db.language.create({ data: { ...language, order: index } }),
      (existing) => db.language.update({ where: { id: existing.id }, data: { order: index } }),
    );
  }

  step("Profil, liens sociaux, qualités et langues");
}

async function seedProjects() {
  const categories = await categoryMap("PROJECT");
  const technologies = await technologyMap();

  for (const [index, project] of projectsData.entries()) {
    const {
      slug,
      technologies: techSlugs,
      features = [],
      challenges = [],
      metrics = [],
      category,
      startDate,
      endDate,
      ...fields
    } = project;

    const payload = {
      ...fields,
      categoryId: categories.get(category) ?? null,
      startDate: toDate(startDate),
      endDate: toDate(endDate),
      order: index,
      published: true,
    };

    const { status, record: saved } = await ensure(
      () => db.project.findUnique({ where: { slug } }),
      () => db.project.create({ data: { slug, ...payload } }),
      () => db.project.update({ where: { slug }, data: payload }),
    );

    // Projet existant laissé intact : ses collections enfants (et donc les
    // traductions EN/AR qui y sont rattachées) ne sont pas touchées.
    if (status === "kept") continue;

    // Création, ou réécriture explicitement demandée : les collections enfants
    // sont remplacées pour correspondre exactement à la source.
    await db.projectTechnology.deleteMany({ where: { projectId: saved.id } });
    await db.projectFeature.deleteMany({ where: { projectId: saved.id } });
    await db.projectChallenge.deleteMany({ where: { projectId: saved.id } });
    await db.projectMetric.deleteMany({ where: { projectId: saved.id } });

    const links = techSlugs
      .map((techSlug, order) => ({ technologyId: technologies.get(techSlug), order }))
      .filter((link): link is { technologyId: string; order: number } => Boolean(link.technologyId))
      .map((link) => ({ ...link, projectId: saved.id }));

    if (links.length) await db.projectTechnology.createMany({ data: links });

    if (features.length) {
      await db.projectFeature.createMany({
        data: features.map((feature, order) => ({ ...feature, projectId: saved.id, order })),
      });
    }
    if (challenges.length) {
      await db.projectChallenge.createMany({
        data: challenges.map((challenge, order) => ({ ...challenge, projectId: saved.id, order })),
      });
    }
    if (metrics.length) {
      await db.projectMetric.createMany({
        data: metrics.map((metric, order) => ({ ...metric, projectId: saved.id, order })),
      });
    }
  }

  step(`${projectsData.length} projets (avec fonctionnalités, défis et métriques)`);
}

async function seedExperiences() {
  const technologies = await technologyMap();

  for (const [index, experience] of experiencesData.entries()) {
    const { company, role, highlights, technologies: techSlugs, startDate, endDate, ...fields } =
      experience;

    const payload = {
      ...fields,
      role,
      startDate: new Date(startDate),
      endDate: toDate(endDate),
      order: index,
    };

    const { status, record: saved } = await ensure(
      () => db.experience.findFirst({ where: { company, role } }),
      () => db.experience.create({ data: { company, ...payload } }),
      (existing) => db.experience.update({ where: { id: existing.id }, data: payload }),
    );

    // Expérience existante laissée intacte, missions et traductions comprises.
    if (status === "kept") continue;

    await db.experienceHighlight.deleteMany({ where: { experienceId: saved.id } });
    await db.experienceTechnology.deleteMany({ where: { experienceId: saved.id } });

    await db.experienceHighlight.createMany({
      data: highlights.map((text, order) => ({ text, order, experienceId: saved.id })),
    });

    const links = techSlugs
      .map((techSlug, order) => ({ technologyId: technologies.get(techSlug), order }))
      .filter((link): link is { technologyId: string; order: number } => Boolean(link.technologyId))
      .map((link) => ({ ...link, experienceId: saved.id }));

    if (links.length) await db.experienceTechnology.createMany({ data: links });
  }

  step(`${experiencesData.length} expériences`);
}

async function seedEducation() {
  for (const [index, education] of educationData.entries()) {
    const { school, degree, startDate, endDate, ...fields } = education;
    const payload = {
      ...fields,
      degree,
      startDate: toDate(startDate),
      endDate: toDate(endDate),
      order: index,
    };

    await ensure(
      () => db.education.findFirst({ where: { school, degree } }),
      () => db.education.create({ data: { school, ...payload } }),
      (existing) => db.education.update({ where: { id: existing.id }, data: payload }),
    );
  }

  step(`${educationData.length} formations`);
}

async function seedAchievements() {
  for (const [index, achievement] of achievementsData.entries()) {
    await ensure(
      () => db.achievement.findFirst({ where: { title: achievement.title } }),
      () => db.achievement.create({ data: { ...achievement, order: index } }),
      (existing) =>
        db.achievement.update({ where: { id: existing.id }, data: { ...achievement, order: index } }),
    );
  }

  step(`${achievementsData.length} réalisations`);
}

async function seedServices() {
  for (const [index, service] of servicesData.entries()) {
    await ensure(
      () => db.service.findFirst({ where: { title: service.title } }),
      () => db.service.create({ data: { ...service, order: index } }),
      (existing) => db.service.update({ where: { id: existing.id }, data: { ...service, order: index } }),
    );
  }

  step(`${servicesData.length} services`);
}

async function seedStatCards() {
  for (const [index, stat] of statCardsData.entries()) {
    await ensure(
      () => db.statCard.findFirst({ where: { source: stat.source } }),
      () => db.statCard.create({ data: { ...stat, order: index } }),
      (existing) => db.statCard.update({ where: { id: existing.id }, data: { ...stat, order: index } }),
    );
  }

  step(`${statCardsData.length} cartes statistiques`);
}

// ───────────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🌱 Amorçage du portfolio de Hamza Fanoune\n");
  console.log(
    `  Base : ${DB_HOST} · mode : ${
      OVERWRITE ? "RÉÉCRITURE des lignes existantes" : "création seulement (existant intact)"
    }\n`,
  );

  await seedAdminUser();
  await seedCategories();
  await seedTechnologies();
  await seedSkills();
  await seedProfile();
  await seedProjects();
  await seedRoadmap(db, step);
  await seedExperiences();
  await seedEducation();
  await seedAchievements();
  await seedServices();
  await seedStatCards();

  console.log(
    `\n  Lignes créées : ${tally.created} · laissées intactes : ${tally.kept} · réécrites : ${tally.overwritten}`,
  );
  console.log("\n✅ Base amorcée. Tout le contenu est désormais éditable depuis /admin.\n");
}

main()
  .catch((error: unknown) => {
    console.error("\n❌ Échec de l'amorçage :\n", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
