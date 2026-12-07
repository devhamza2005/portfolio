/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  MISE À JOUR DU CONTENU — PORTFOLIO V2
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Simulation (par défaut — n'écrit RIEN) :
 *    npm run db:content-v2
 *
 *  Application :
 *    npm run db:content-v2 -- --apply
 *
 *  Base distante (ex. Neon) : refusée sans confirmation explicite de l'hôte :
 *    npm run db:content-v2 -- --apply --confirm-host=<hôte exact>
 *
 *  Contenu appliqué : prisma/content/portfolio-v2.data.ts.
 *
 *  Garanties :
 *   • IDEMPOTENT — une valeur déjà à sa cible est ignorée ; relancer ne fait rien.
 *   • NON DESTRUCTIF — un champ existant n'est modifié que s'il vaut encore sa
 *     valeur d'origine (`from`). Toute autre valeur (édition faite dans /admin)
 *     est signalée en CONFLIT et n'est pas écrite. Aucune suppression : les
 *     projets retirés sont dépubliés, les entrées de roadmap masquées.
 *   • ATOMIQUE — en mode --apply, tout est écrit dans UNE transaction ; la
 *     moindre erreur annule l'ensemble. Si la simulation révèle un conflit,
 *     --apply refuse de s'exécuter (sauf --skip-conflicts, qui n'écrit que le
 *     reste).
 *   • Aucun compte utilisateur, aucun média, aucune autre table n'est touché.
 *
 *  ⚠️ Next.js met les pages en cache : après une application sur une base
 *  servie par un site déjà déployé, il faut un redéploiement (ou un
 *  redémarrage en local) pour voir le nouveau contenu.
 */

import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { planEducationOrder } from "./content/education-order";
import {
  CERTIFICATIONS,
  EDUCATION_ORDER_SHIFT,
  EXPERIENCE_ORDER_SHIFT,
  NEW_CATEGORIES,
  NEW_EDUCATION,
  NEW_EXPERIENCES,
  NEW_PROJECTS,
  NEW_TECHNOLOGIES,
  PROFILE_CHANGES,
  PROJECT_UPDATES,
  ROADMAP_CHANGES,
  ROADMAP_NEW,
  ROADMAP_STAGE_PLANS,
  STAT_CARD_CHANGES,
  TRANSLATIONS,
  type Change,
  type TranslationRef,
} from "./content/portfolio-v2.data";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const SKIP_CONFLICTS = args.includes("--skip-conflicts");
const CONFIRM_HOST = args.find((arg) => arg.startsWith("--confirm-host="))?.split("=")[1];

const connectionString = process.env["DIRECT_DATABASE_URL"] || process.env["DATABASE_URL"];
if (!connectionString) throw new Error("DATABASE_URL est absent.");

const target = new URL(connectionString);
const HOST = target.hostname;
const IS_LOCAL = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(HOST);

if (APPLY && !IS_LOCAL && CONFIRM_HOST !== HOST) {
  throw new Error(
    `Base distante (${HOST}) : --apply exige --confirm-host=${HOST}. Rien n'a été écrit.`,
  );
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 2, connectionTimeoutMillis: 20_000 }),
});

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
type Kind = "CRÉATION" | "MODIF" | "DÉJÀ À JOUR" | "CONFLIT" | "BLOQUÉ" | "INFO";
type Line = { kind: Kind; scope: string; detail: string };

const lines: Line[] = [];
const log = (kind: Kind, scope: string, detail: string) => lines.push({ kind, scope, detail });

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const short = (value: unknown) => {
  const text = JSON.stringify(value ?? null);
  return text.length > 70 ? `${text.slice(0, 67)}…` : text;
};

/**
 * Applique `from → to` sur un champ, sans jamais écraser une valeur inattendue.
 * Rend la valeur à écrire, ou `undefined` si rien ne doit l'être.
 */
function guarded(scope: string, field: string, current: unknown, change: Change): unknown {
  if (same(current, change.to)) {
    log("DÉJÀ À JOUR", scope, field);
    return undefined;
  }
  if (!same(current, change.from) && !(change.alsoFrom ?? []).some((value) => same(current, value))) {
    log("CONFLIT", scope, `${field} : valeur actuelle ${short(current)} ≠ attendue ${short(change.from)} — non modifié`);
    return undefined;
  }
  log("MODIF", scope, `${field} : ${short(current)} → ${short(change.to)}`);
  return change.to;
}

// ───────────────────────────────────────────────────────────────────────────

async function run(tx: Tx, write: boolean) {
  // ── Catégories et technologies ─────────────────────────────────────────
  for (const category of NEW_CATEGORIES) {
    const where = { kind_slug: { kind: category.kind, slug: category.slug } };
    if (await tx.category.findUnique({ where })) log("DÉJÀ À JOUR", `catégorie ${category.slug}`, "présente");
    else {
      log("CRÉATION", `catégorie ${category.slug}`, category.name);
      if (write) await tx.category.create({ data: { ...category, order: 99 } });
    }
  }

  const techCategories = new Map(
    (await tx.category.findMany({ where: { kind: "TECH" }, select: { id: true, slug: true } })).map((c) => [c.slug, c.id]),
  );
  for (const tech of NEW_TECHNOLOGIES) {
    if (await tx.technology.findUnique({ where: { slug: tech.slug } })) {
      log("DÉJÀ À JOUR", `technologie ${tech.slug}`, "présente (inchangée)");
      continue;
    }
    const clash = await tx.technology.findUnique({ where: { name: tech.name } });
    if (clash) {
      log("CONFLIT", `technologie ${tech.slug}`, `le nom « ${tech.name} » existe déjà sous le slug ${clash.slug}`);
      continue;
    }
    log("CRÉATION", `technologie ${tech.slug}`, `${tech.name} (masquée)`);
    if (write)
      await tx.technology.create({
        data: { slug: tech.slug, name: tech.name, categoryId: techCategories.get(tech.category) ?? null, visible: false, order: 200 },
      });
  }

  const techId = async (slug: string) => (await tx.technology.findUnique({ where: { slug }, select: { id: true } }))?.id;

  // ── Nouveaux projets ───────────────────────────────────────────────────
  for (const project of NEW_PROJECTS) {
    const scope = `projet ${project.slug}`;
    const existing = await tx.project.findUnique({ where: { slug: project.slug } });
    if (existing) {
      log("DÉJÀ À JOUR", scope, "déjà présent — laissé intact");
      continue;
    }
    const category = await tx.category.findFirst({ where: { kind: "PROJECT", slug: project.categorySlug } });
    log(
      "CRÉATION",
      scope,
      `« ${project.title} » ${project.status} publié=${project.published} vedette=${project.featured} ordre=${project.order} · ${project.technologies.length} techno · ${project.features.length} fonctionnalités · ${project.metrics.length} métriques · 0 image`,
    );
    if (!write) continue;

    const { technologies, features, metrics, ...rest } = project;
    const fields: Omit<typeof rest, "categorySlug"> & { categorySlug?: string } = { ...rest };
    delete fields.categorySlug;
    const created = await tx.project.create({
      data: { ...fields, categoryId: category?.id ?? null },
    });
    for (const [order, techSlug] of technologies.entries()) {
      const id = await techId(techSlug);
      if (!id) throw new Error(`Technologie introuvable : ${techSlug}`);
      await tx.projectTechnology.create({ data: { projectId: created.id, technologyId: id, order } });
    }
    for (const [order, feature] of features.entries())
      await tx.projectFeature.create({ data: { projectId: created.id, order, title: feature.title, description: feature.description ?? null, iconKey: feature.iconKey ?? null } });
    for (const [order, metric] of metrics.entries())
      await tx.projectMetric.create({ data: { projectId: created.id, order, label: metric.label, value: metric.value, unit: metric.unit ?? null, iconKey: metric.iconKey ?? null } });
  }

  // ── Projets existants ──────────────────────────────────────────────────
  for (const update of PROJECT_UPDATES) {
    const scope = `projet ${update.slug}`;
    const project = await tx.project.findUnique({ where: { slug: update.slug } });
    if (!project) {
      log("CONFLIT", scope, "introuvable — ignoré");
      continue;
    }

    const data: Record<string, unknown> = {};
    for (const [field, change] of Object.entries(update.changes)) {
      const value = guarded(scope, field, (project as Record<string, unknown>)[field], change!);
      if (value !== undefined) data[field] = value;
    }
    if (write && Object.keys(data).length) await tx.project.update({ where: { id: project.id }, data });

    if (update.addTechnologies?.length) {
      const links = await tx.projectTechnology.findMany({ where: { projectId: project.id }, select: { technologyId: true, order: true } });
      let next = links.reduce((max, link) => Math.max(max, link.order), -1) + 1;
      for (const techSlug of update.addTechnologies) {
        const id = await techId(techSlug);
        if (id && links.some((link) => link.technologyId === id)) {
          log("DÉJÀ À JOUR", scope, `techno ${techSlug} déjà liée`);
          continue;
        }
        log("CRÉATION", scope, `lien techno ${techSlug}`);
        if (!write) continue;
        if (!id) throw new Error(`Technologie introuvable : ${techSlug}`);
        await tx.projectTechnology.create({ data: { projectId: project.id, technologyId: id, order: next++ } });
      }
    }

    if (update.setTechnologies) {
      // Liste ordonnée des technologies liées, sous garde `from → to`. Seuls
      // les LIENS projet ↔ technologie sont remplacés : aucune technologie
      // n'est supprimée de la base.
      const links = await tx.projectTechnology.findMany({
        where: { projectId: project.id },
        orderBy: { order: "asc" },
        select: { technology: { select: { slug: true } } },
      });
      const current = links.map((link) => link.technology.slug);
      const value = guarded(scope, "technologies", current, update.setTechnologies);
      if (value !== undefined) {
        const target = value as string[];
        const ids: string[] = [];
        for (const techSlug of target) {
          const id = await techId(techSlug);
          // En simulation, une technologie créée par ce même passage n'existe pas encore.
          if (!id && write) throw new Error(`Technologie introuvable : ${techSlug}`);
          if (id) ids.push(id);
        }
        if (write) {
          await tx.projectTechnology.deleteMany({ where: { projectId: project.id } });
          for (const [order, technologyId] of ids.entries())
            await tx.projectTechnology.create({ data: { projectId: project.id, technologyId, order } });
        }
      }
    }

    if (update.addFeatures?.length) {
      const existing = await tx.projectFeature.findMany({ where: { projectId: project.id }, select: { title: true, order: true } });
      let next = existing.reduce((max, row) => Math.max(max, row.order), -1) + 1;
      for (const feature of update.addFeatures) {
        if (existing.some((row) => row.title === feature.title)) {
          log("DÉJÀ À JOUR", scope, `fonctionnalité « ${feature.title} » présente`);
          continue;
        }
        log("CRÉATION", scope, `fonctionnalité « ${feature.title} »`);
        if (write)
          await tx.projectFeature.create({ data: { projectId: project.id, order: next++, title: feature.title, description: feature.description ?? null, iconKey: feature.iconKey ?? null } });
      }
    }

    if (update.addMetrics?.length) {
      const existing = await tx.projectMetric.findMany({ where: { projectId: project.id }, select: { label: true, order: true } });
      let next = existing.reduce((max, row) => Math.max(max, row.order), -1) + 1;
      for (const metric of update.addMetrics) {
        if (existing.some((row) => row.label === metric.label)) {
          log("DÉJÀ À JOUR", scope, `métrique « ${metric.label} » présente`);
          continue;
        }
        log("CRÉATION", scope, `métrique « ${metric.label} » = ${metric.value}`);
        if (write)
          await tx.projectMetric.create({ data: { projectId: project.id, order: next++, label: metric.label, value: metric.value, unit: metric.unit ?? null, iconKey: metric.iconKey ?? null } });
      }
    }
  }

  // ── Roadmap ────────────────────────────────────────────────────────────
  for (const change of ROADMAP_CHANGES) {
    const scope = `roadmap ${change.key}`;
    const entry = await tx.roadmapProject.findUnique({ where: { key: change.key }, include: { stages: true } });
    if (!entry) {
      log("CONFLIT", scope, "introuvable — ignoré");
      continue;
    }
    const data: Record<string, unknown> = {};

    if (change.visible) {
      const allCompleted = entry.stages.length === 10 && entry.stages.every((stage) => stage.status === "COMPLETED");
      if (change.onlyIfAllCompleted && !allCompleted && entry.visible) {
        log("INFO", scope, "avancement modifié depuis l'import (confirmé ?) — visibilité laissée intacte");
      } else {
        const value = guarded(scope, "visible", entry.visible, change.visible);
        if (value !== undefined) data["visible"] = value;
      }
    }
    if (change.name) {
      const value = guarded(scope, "name", entry.name, change.name);
      if (value !== undefined) data["name"] = value;
    }
    if (change.techs) {
      const value = guarded(scope, "techs", entry.techs, change.techs);
      if (value !== undefined) data["techs"] = value;
    }
    if (change.linkProjectSlug) {
      const project = await tx.project.findUnique({ where: { slug: change.linkProjectSlug }, select: { id: true } });
      if (!project && !write) log("MODIF", scope, `lien vers ${change.linkProjectSlug} (projet créé par ce script)`);
      else if (project && entry.projectId === project.id) log("DÉJÀ À JOUR", scope, `lien vers ${change.linkProjectSlug}`);
      else if (entry.projectId) log("CONFLIT", scope, "déjà lié à un autre projet — non modifié");
      else if (project) {
        log("MODIF", scope, `lien vers ${change.linkProjectSlug}`);
        data["projectId"] = project.id;
      }
    }
    if (write && Object.keys(data).length) await tx.roadmapProject.update({ where: { id: entry.id }, data });
  }

  for (const entry of ROADMAP_NEW) {
    const scope = `roadmap ${entry.key}`;
    if (await tx.roadmapProject.findUnique({ where: { key: entry.key } })) {
      log("DÉJÀ À JOUR", scope, "présente — laissée intacte");
      continue;
    }
    log("CRÉATION", scope, `« ${entry.name} » masquée, sans étape (avancement à renseigner)`);
    if (!write) continue;
    const project = await tx.project.findUnique({ where: { slug: entry.projectSlug }, select: { id: true } });
    await tx.roadmapProject.create({
      data: { key: entry.key, name: entry.name, techs: entry.techs, order: entry.order, visible: false, projectId: project?.id ?? null },
    });
  }

  // ── Roadmap : avancement réel, étape par étape ─────────────────────────
  for (const plan of ROADMAP_STAGE_PLANS) {
    const scope = `roadmap ${plan.key}`;
    const entry = await tx.roadmapProject.findUnique({ where: { key: plan.key }, include: { stages: true } });
    if (!entry) {
      // Créée plus haut dans ce même passage (simulation sur une base vierge).
      log(write ? "CONFLIT" : "MODIF", scope, write ? "introuvable — ignorée" : "étapes (entrée créée par ce script)");
      continue;
    }
    const current: Record<string, string> | "none" = entry.stages.length
      ? Object.fromEntries(entry.stages.map((stage) => [stage.stage, stage.status]))
      : "none";
    const normalized = (value: Record<string, string> | "none") =>
      value === "none" ? "none" : Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
    const target = guarded(scope, "étapes", normalized(current), {
      from: normalized(plan.stages.from),
      alsoFrom: (plan.stages.alsoFrom ?? []).map(normalized),
      to: normalized(plan.stages.to),
    });
    if (target !== undefined && write) {
      for (const [order, stage] of Object.keys(plan.stages.to).entries()) {
        const status = plan.stages.to[stage as keyof typeof plan.stages.to];
        await tx.roadmapStage.upsert({
          where: { roadmapProjectId_stage: { roadmapProjectId: entry.id, stage } },
          create: { roadmapProjectId: entry.id, stage, status, order },
          update: { status },
        });
      }
    }
    // Visibilité seulement si les étapes sont (ou deviennent) celles du plan.
    if (plan.visible && (target !== undefined || same(normalized(current), normalized(plan.stages.to)))) {
      const fresh = await tx.roadmapProject.findUnique({ where: { id: entry.id }, select: { visible: true } });
      const value = guarded(scope, "visible", fresh?.visible, plan.visible);
      if (write && value !== undefined) await tx.roadmapProject.update({ where: { id: entry.id }, data: { visible: value as boolean } });
    }
  }

  // ── Formation ──────────────────────────────────────────────────────────
  const educationScope = `formation ${NEW_EDUCATION.school} — ${NEW_EDUCATION.degree}`;
  if (await tx.education.findFirst({ where: { school: NEW_EDUCATION.school, degree: NEW_EDUCATION.degree } })) {
    log("DÉJÀ À JOUR", educationScope, "présente");
  } else {
    log("CRÉATION", educationScope, `${NEW_EDUCATION.status}, sans date (non communiquée)`);
    if (write) await tx.education.create({ data: { ...NEW_EDUCATION } });
  }
  for (const shift of EDUCATION_ORDER_SHIFT) {
    const scope = `formation ${shift.degree}`;
    const rows = await tx.education.findMany({
      where: { degree: shift.degree },
      select: { id: true, school: true, order: true },
      take: 2,
    });
    const plan = planEducationOrder(rows, shift.schools, shift.order);
    log(plan.kind, scope, plan.detail);
    if (write && plan.kind === "MODIF") {
      await tx.education.update({ where: { id: plan.id }, data: { order: plan.order } });
    }
  }

  // ── Profil et statistiques ─────────────────────────────────────────────
  const profile = await tx.profile.findUnique({ where: { id: "profile" } });
  if (!profile) log("CONFLIT", "profil", "introuvable");
  else {
    const data: Record<string, unknown> = {};
    for (const [field, change] of Object.entries(PROFILE_CHANGES)) {
      const value = guarded("profil", field, (profile as Record<string, unknown>)[field], change);
      if (value !== undefined) data[field] = value;
    }
    if (write && Object.keys(data).length) await tx.profile.update({ where: { id: "profile" }, data });
  }
  for (const card of STAT_CARD_CHANGES) {
    const scope = `statistique ${card.source}`;
    const row = await tx.statCard.findFirst({ where: { source: card.source as never } });
    if (!row) {
      log("CONFLIT", scope, "introuvable");
      continue;
    }
    const value = guarded(scope, "label", row.label, card.label);
    if (write && value !== undefined) await tx.statCard.update({ where: { id: row.id }, data: { label: value as string } });
  }

  // ── Expériences ────────────────────────────────────────────────────────
  for (const experience of NEW_EXPERIENCES) {
    const scope = `expérience ${experience.company}`;
    if (await tx.experience.findFirst({ where: { company: experience.company, role: experience.role } })) {
      log("DÉJÀ À JOUR", scope, "présente — laissée intacte");
      continue;
    }
    const missing = [
      !experience.startDate && "date de début",
      !experience.current && !experience.endDate && "date de fin",
    ].filter(Boolean);
    if (missing.length) {
      log("BLOQUÉ", scope, `${missing.join(" et ")} manquante(s) — aucune date inventée ; à renseigner dans portfolio-v2.data.ts`);
      continue;
    }
    log("CRÉATION", scope, `${experience.role} (${experience.highlights.length} missions)`);
    if (!write) continue;
    const created = await tx.experience.create({
      data: {
        company: experience.company,
        role: experience.role,
        employmentType: experience.employmentType,
        workMode: experience.workMode,
        startDate: new Date(experience.startDate!),
        endDate: experience.endDate ? new Date(experience.endDate) : null,
        current: experience.current,
        description: experience.description,
        order: experience.order,
      },
    });
    for (const [order, text] of experience.highlights.entries())
      await tx.experienceHighlight.create({ data: { experienceId: created.id, order, text } });
    for (const [order, techSlug] of experience.technologies.entries()) {
      const id = await techId(techSlug);
      if (id) await tx.experienceTechnology.create({ data: { experienceId: created.id, technologyId: id, order } });
    }
  }

  for (const shift of EXPERIENCE_ORDER_SHIFT) {
    const scope = `expérience ${shift.company}`;
    const row = await tx.experience.findFirst({ where: { company: shift.company, role: shift.role } });
    if (!row) {
      log("CONFLIT", scope, "introuvable — ignorée");
      continue;
    }
    const value = guarded(scope, "order", row.order, shift.order);
    if (write && value !== undefined) await tx.experience.update({ where: { id: row.id }, data: { order: value as number } });
  }

  // ── Certifications ─────────────────────────────────────────────────────
  // Doublon = même nom ET même organisme : jamais recréée, jamais modifiée.
  for (const cert of CERTIFICATIONS) {
    const scope = `certification « ${cert.name} »`;
    const existing = await tx.certification.findMany({ where: { name: cert.name, issuer: cert.issuer }, select: { id: true } });
    if (existing.length > 1) {
      log("CONFLIT", scope, `${existing.length} lignes identiques déjà présentes — rien n'est ajouté`);
      continue;
    }
    if (existing.length === 1) {
      log("DÉJÀ À JOUR", scope, "présente — laissée intacte");
      continue;
    }
    log("CRÉATION", scope, `${cert.issuer}, obtenue le ${cert.issueDate}, ordre ${cert.order} — sans image, PDF, identifiant, expiration ni lien`);
    if (write)
      await tx.certification.create({
        data: {
          name: cert.name,
          issuer: cert.issuer,
          issueDate: new Date(cert.issueDate),
          description: cert.description,
          order: cert.order,
          // Laissés vides volontairement (non fournis / ajoutés à la main dans /admin).
          expiryDate: null,
          credentialId: null,
          credentialUrl: null,
          imageId: null,
          fileUrl: null,
          featured: false,
          visible: true,
        },
      });
  }

  // ── Traductions ────────────────────────────────────────────────────────
  for (const translation of TRANSLATIONS) {
    const scope = `traduction ${describe(translation.ref)}`;
    const entityId = await resolve(tx, translation.ref);
    if (!entityId) {
      // Entité absente : créée plus haut dans ce même passage (simulation),
      // ou bloquée (expérience à laquelle il manque une date).
      const ref = translation.ref;
      const experience =
        ref.entity === "experience" || ref.entity === "experienceHighlight"
          ? NEW_EXPERIENCES.find((e) => e.company === ref.company && e.role === ref.role)
          : undefined;
      const blocked = experience !== undefined && (!experience.startDate || (!experience.current && !experience.endDate));
      if (blocked) log("BLOQUÉ", scope, "en attente de l'expérience (date manquante)");
      else if (write) log("CONFLIT", scope, "entité introuvable");
      else log("CRÉATION", scope, `${count(translation)} valeur(s) EN/AR`);
      continue;
    }
    for (const locale of ["en", "ar"] as const) {
      for (const [field, value] of Object.entries(translation[locale])) {
        const where = { entity_entityId_locale_field: { entity: translation.ref.entity, entityId, locale, field } };
        const existing = await tx.translation.findUnique({ where });
        if (existing && existing.value === value) {
          log("DÉJÀ À JOUR", scope, `${locale}.${field}`);
        } else if (existing) {
          log("CONFLIT", scope, `${locale}.${field} existe avec une autre valeur — non écrasée`);
        } else {
          log("CRÉATION", scope, `${locale}.${field}`);
          if (write) await tx.translation.create({ data: { entity: translation.ref.entity, entityId, locale, field, value } });
        }
      }
    }
  }
}

const describe = (ref: TranslationRef) =>
  ref.entity === "project" ? `projet ${ref.slug}`
  : ref.entity === "projectFeature" ? `fonctionnalité ${ref.slug} « ${ref.title} »`
  : ref.entity === "projectMetric" ? `métrique ${ref.slug} « ${ref.label} »`
  : ref.entity === "education" ? `formation ${ref.school}`
  : ref.entity === "experience" ? `expérience ${ref.company}`
  : ref.entity === "experienceHighlight" ? `mission ${ref.company}`
  : ref.entity === "statCard" ? `statistique ${ref.source}`
  : ref.entity === "certification" ? `certification « ${ref.name} »`
  : "profil";

const count = (t: { en: Record<string, string>; ar: Record<string, string> }) =>
  Object.keys(t.en).length + Object.keys(t.ar).length;

async function resolve(tx: Tx, ref: TranslationRef): Promise<string | null> {
  const projectId = async (slug: string) => (await tx.project.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null;
  switch (ref.entity) {
    case "project":
      return projectId(ref.slug);
    case "projectFeature": {
      const id = await projectId(ref.slug);
      return id ? ((await tx.projectFeature.findFirst({ where: { projectId: id, title: ref.title }, select: { id: true } }))?.id ?? null) : null;
    }
    case "projectMetric": {
      const id = await projectId(ref.slug);
      return id ? ((await tx.projectMetric.findFirst({ where: { projectId: id, label: ref.label }, select: { id: true } }))?.id ?? null) : null;
    }
    case "education":
      return (await tx.education.findFirst({ where: { school: ref.school, degree: ref.degree }, select: { id: true } }))?.id ?? null;
    case "experience":
      return (await tx.experience.findFirst({ where: { company: ref.company, role: ref.role }, select: { id: true } }))?.id ?? null;
    case "experienceHighlight": {
      const exp = await tx.experience.findFirst({ where: { company: ref.company, role: ref.role }, select: { id: true } });
      return exp ? ((await tx.experienceHighlight.findFirst({ where: { experienceId: exp.id, text: ref.text }, select: { id: true } }))?.id ?? null) : null;
    }
    case "certification":
      return (await tx.certification.findFirst({ where: { name: ref.name, issuer: ref.issuer }, select: { id: true } }))?.id ?? null;
    case "statCard":
      return (await tx.statCard.findFirst({ where: { source: ref.source as never }, select: { id: true } }))?.id ?? null;
    case "profile":
      return "profile";
  }
}

// ───────────────────────────────────────────────────────────────────────────

function printReport() {
  const order: Kind[] = ["CONFLIT", "BLOQUÉ", "CRÉATION", "MODIF", "INFO", "DÉJÀ À JOUR"];
  for (const kind of order) {
    const group = lines.filter((line) => line.kind === kind);
    if (!group.length) continue;
    console.log(`\n── ${kind} (${group.length}) ${"─".repeat(Math.max(0, 60 - kind.length))}`);
    for (const line of kind === "DÉJÀ À JOUR" ? group.slice(0, 0) : group) console.log(`  ${line.scope} — ${line.detail}`);
    if (kind === "DÉJÀ À JOUR") console.log("  (détail masqué)");
  }
  const tally = Object.fromEntries(order.map((kind) => [kind, lines.filter((line) => line.kind === kind).length]));
  console.log(`\nBilan : ${order.map((kind) => `${kind}=${tally[kind]}`).join(" · ")}`);
  return tally;
}

async function main() {
  console.log(`\n📝 Portfolio V2 — mise à jour du contenu — base : ${HOST}${target.pathname}`);
  console.log(`   Mode : ${APPLY ? "APPLICATION (--apply)" : "SIMULATION — aucune écriture (ajoutez --apply)"}`);

  // 1. Toujours une simulation d'abord, dans une transaction annulée.
  await db
    .$transaction(async (tx) => {
      await run(tx, false);
      throw new RollbackSignal();
    }, { timeout: 60_000 })
    .catch((error: unknown) => {
      if (!(error instanceof RollbackSignal)) throw error;
    });
  const tally = printReport();

  if (!APPLY) {
    console.log("\n   Simulation terminée. Pour appliquer : npm run db:content-v2 -- --apply\n");
    return;
  }
  if (tally["CONFLIT"] && !SKIP_CONFLICTS) {
    console.error("\n❌ Conflits détectés : rien n'a été écrit. Examinez-les, ou relancez avec --skip-conflicts.\n");
    process.exitCode = 1;
    return;
  }

  // 2. Application réelle, atomique.
  lines.length = 0;
  await db.$transaction(async (tx) => {
    await run(tx, true);
    if (!SKIP_CONFLICTS && lines.some((line) => line.kind === "CONFLIT" || line.kind === "BLOQUÉ")) {
      throw new Error("Un conflit ou blocage est apparu pendant l’application.");
    }
  }, { timeout: 120_000, isolationLevel: "Serializable" });
  console.log("\n✅ Application terminée (transaction validée).");
  const applied = lines.filter((line) => line.kind === "CRÉATION" || line.kind === "MODIF").length;
  console.log(`   ${applied} écriture(s) effectuée(s).\n`);
}

class RollbackSignal extends Error {}

main()
  .catch((error: unknown) => {
    console.error("\n❌ Échec — transaction annulée, rien n'a été écrit :\n", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
