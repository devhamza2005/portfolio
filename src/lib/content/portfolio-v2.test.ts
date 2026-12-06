import * as Lucide from "lucide-react";
import { describe, expect, it } from "vitest";

import {
  CERTIFICATIONS,
  EDUCATION_ORDER_SHIFT,
  EXPERIENCE_ORDER_SHIFT,
  FEATURED_ORDER,
  NEW_EDUCATION,
  NEW_EXPERIENCES,
  NEW_PROJECTS,
  NEW_TECHNOLOGIES,
  PROFILE_CHANGES,
  PROJECT_UPDATES,
  RETIRED_PROJECTS,
  ROADMAP_CHANGES,
  ROADMAP_NEW,
  ROADMAP_STAGE_PLANS,
  TRANSLATIONS,
} from "../../../prisma/content/portfolio-v2.data";
import { projectPhase } from "@/config/roadmap";
import { CONTENT_REGISTRY } from "@/lib/i18n/content-registry";
import { roadmapFromDatabase } from "@/lib/roadmap/from-database";
import { certificationSchema, educationSchema, experienceSchema } from "@/schemas/career.schema";
import { profileSchema } from "@/schemas/profile.schema";
import { projectSchema } from "@/schemas/project.schema";

/** Projets présents en base avant la mise à jour (inventaire du 05/12/2026). */
const EXISTING_SLUGS = [
  "convention-management-casa-prestations",
  "parking-management-rfid",
  "cabinet-medical",
  "todo-list-avancee",
  "devops-cicd-chatbot",
  "annuaire-telephonique",
  "refonte-abs-competence",
];
/** Technologies présentes en base avant la mise à jour. */
const EXISTING_TECHS = ["nextjs", "react", "java", "spring-boot", "postgresql", "git", "github", "html5", "css3", "javascript"];
const TARGET_INVENTORY = [
  "parking-management-rfid",
  "convention-management-casa-prestations",
  "protectassistance",
  "cabinet-medical",
  "pipeline-devops-cabinet-medical-v2",
  "refonte-abs-competence",
  "portfolio-personnel",
  "barbrly",
  "harfty",
];

/** État final simulé : base initiale + créations + modifications. */
function finalProjects() {
  const state = new Map<string, { published: boolean; featured: boolean; order: number }>();
  const initial: Record<string, [boolean, boolean, number]> = {
    "convention-management-casa-prestations": [true, true, 0],
    "parking-management-rfid": [true, false, 1],
    "cabinet-medical": [true, false, 2],
    "todo-list-avancee": [true, false, 3],
    "devops-cicd-chatbot": [true, false, 4],
    "annuaire-telephonique": [true, false, 5],
    "refonte-abs-competence": [true, false, 6],
  };
  for (const [slug, [published, featured, order]] of Object.entries(initial)) state.set(slug, { published, featured, order });
  for (const p of NEW_PROJECTS) state.set(p.slug, { published: p.published, featured: p.featured, order: p.order });
  for (const u of PROJECT_UPDATES) {
    const row = state.get(u.slug)!;
    for (const [field, change] of Object.entries(u.changes)) {
      if (field in row) (row as Record<string, unknown>)[field] = change!.to;
    }
  }
  return state;
}

describe("Portfolio V2 — inventaire des projets", () => {
  it("l'inventaire cible contient exactement les neuf projets retenus", () => {
    const state = finalProjects();
    const kept = [...state.entries()].filter(([slug]) => !(RETIRED_PROJECTS as readonly string[]).includes(slug)).map(([slug]) => slug);
    expect(kept.sort()).toEqual([...TARGET_INVENTORY].sort());
  });

  it("les projets retirés sont dépubliés (pas supprimés)", () => {
    const state = finalProjects();
    for (const slug of RETIRED_PROJECTS) expect(state.get(slug)?.published).toBe(false);
  });

  it("exactement trois projets mis en avant, dans l'ordre demandé", () => {
    const state = finalProjects();
    const featured = [...state.entries()]
      .filter(([, row]) => row.featured && row.published)
      .sort(([, a], [, b]) => a.order - b.order)
      .map(([slug]) => slug);
    expect(featured).toEqual([...FEATURED_ORDER]);
    // Ce sont aussi les trois premiers de la liste générale.
    const all = [...state.entries()].filter(([, r]) => r.published).sort(([, a], [, b]) => a.order - b.order).map(([s]) => s);
    expect(all.slice(0, 3)).toEqual([...FEATURED_ORDER]);
  });

  it("les ordres d'affichage sont uniques", () => {
    const orders = [...finalProjects().values()].map((row) => row.order);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it("chaque nouveau projet est valide selon le schéma du CMS", () => {
    for (const p of NEW_PROJECTS) {
      const result = projectSchema.safeParse({
        ...p,
        categoryId: p.categorySlug,
        technologies: p.technologies,
        features: p.features,
        metrics: p.metrics,
        images: [],
      });
      expect(result.success, `${p.slug} : ${JSON.stringify(result.error?.issues)}`).toBe(true);
    }
  });

  it("chaque valeur cible d'un projet existant respecte le schéma du CMS", () => {
    const shape = projectSchema.shape as Record<string, { safeParse: (v: unknown) => { success: boolean } }>;
    for (const u of PROJECT_UPDATES) {
      expect(EXISTING_SLUGS).toContain(u.slug);
      for (const [field, change] of Object.entries(u.changes)) {
        if (field === "order") continue; // géré par le tri, pas par le formulaire
        expect(shape[field]!.safeParse(change!.to).success, `${u.slug}.${field}`).toBe(true);
      }
    }
  });
});

describe("Portfolio V2 — aucune donnée inventée", () => {
  it("seul le portfolio porte des liens (démo et dépôt vérifiés publics)", () => {
    for (const p of NEW_PROJECTS) {
      if (p.slug === "portfolio-personnel") {
        expect(p.demoUrl).toBe("https://portfolio-six-weld-42.vercel.app");
        expect(p.repoUrl).toBe("https://github.com/devhamza2005/portfolio");
      } else {
        expect(p.demoUrl, p.slug).toBeNull();
        expect(p.repoUrl, p.slug).toBeNull();
      }
    }
  });

  it("le pipeline DevOps est un brouillon, sans outil, techno, fonctionnalité ni héritage du ChatBot", () => {
    const devops = NEW_PROJECTS.find((p) => p.slug === "pipeline-devops-cabinet-medical-v2")!;
    expect(devops.published).toBe(false);
    expect(devops.featured).toBe(false);
    expect(devops.technologies).toEqual([]);
    expect(devops.features).toEqual([]);
    expect(devops.metrics).toEqual([]);
    const texts = [
      JSON.stringify(devops),
      JSON.stringify(TRANSLATIONS.filter((t) => "slug" in t.ref && t.ref.slug === devops.slug)),
    ].join(" ");
    expect(texts).not.toMatch(/chat ?bot|chatbot/i);
    expect(texts).not.toMatch(/jenkins|docker|kubernetes|github actions|sonarqube|terraform|ansible|aws|azure|gcp/i);
  });

  it("aucune référence au ChatBot dans les nouveaux contenus ni leurs traductions", () => {
    expect(JSON.stringify(NEW_PROJECTS)).not.toMatch(/chat ?bot/i);
    expect(JSON.stringify(TRANSLATIONS)).not.toMatch(/chat ?bot/i);
  });

  it("les fonctionnalités prévues ne sont jamais créées comme fonctionnalités réalisées", () => {
    for (const slug of ["barbrly", "harfty", "protectassistance", "pipeline-devops-cabinet-medical-v2"]) {
      expect(NEW_PROJECTS.find((p) => p.slug === slug)!.features).toEqual([]);
    }
    const barbrly = NEW_PROJECTS.find((p) => p.slug === "barbrly")!;
    expect(barbrly.status).toBe("IN_PROGRESS");
    expect(barbrly.overview).toMatch(/prévues ou en cours de développement/);
  });

  it("dates : uniquement celles confirmées, aucune pour la formation", () => {
    expect(NEW_EDUCATION.startDate).toBeNull();
    expect(NEW_EDUCATION.endDate).toBeNull();

    const zullad = NEW_EXPERIENCES.find((e) => e.company === "Zullad")!;
    expect(zullad).toMatchObject({ startDate: "2026-09-28", endDate: null, current: true, workMode: "REMOTE" });

    const alvon = NEW_EXPERIENCES.find((e) => e.company === "ALVON DIGITAL GROUP")!;
    expect(alvon).toMatchObject({ startDate: "2026-09-21", endDate: "2026-11-23", current: false, workMode: null });
  });

  it("les seules métriques ajoutées sont des valeurs fournies", () => {
    const allowed = new Set(["9", "8", "27", "1", "286", "3"]);
    const values = [
      ...NEW_PROJECTS.flatMap((p) => p.metrics.map((m) => m.value)),
      ...PROJECT_UPDATES.flatMap((u) => (u.addMetrics ?? []).map((m) => m.value)),
    ];
    for (const value of values) expect(allowed.has(value), value).toBe(true);
  });
});

describe("Portfolio V2 — technologies", () => {
  it("toute technologie référencée existe déjà ou est créée par le script", () => {
    const known = new Set([...EXISTING_TECHS, ...NEW_TECHNOLOGIES.map((t) => t.slug)]);
    const used = [
      ...NEW_PROJECTS.flatMap((p) => p.technologies),
      ...PROJECT_UPDATES.flatMap((u) => u.addTechnologies ?? []),
      ...NEW_EXPERIENCES.flatMap((e) => e.technologies),
    ];
    for (const slug of used) expect(known.has(slug), slug).toBe(true);
  });

  it("aucun doublon de slug ou de nom parmi les technologies créées", () => {
    expect(new Set(NEW_TECHNOLOGIES.map((t) => t.slug)).size).toBe(NEW_TECHNOLOGIES.length);
    expect(new Set(NEW_TECHNOLOGIES.map((t) => t.name.toLowerCase())).size).toBe(NEW_TECHNOLOGIES.length);
  });
});

describe("Portfolio V2 — traductions", () => {
  it("chaque traduction cible un champ traduisible du registre, en EN et en AR", () => {
    for (const t of TRANSLATIONS) {
      const def = CONTENT_REGISTRY[t.ref.entity as keyof typeof CONTENT_REGISTRY];
      expect(def, t.ref.entity).toBeDefined();
      expect(Object.keys(t.en).sort(), JSON.stringify(t.ref)).toEqual(Object.keys(t.ar).sort());
      for (const field of Object.keys(t.en)) expect(def.fields, `${t.ref.entity}.${field}`).toContain(field);
      for (const value of [...Object.values(t.en), ...Object.values(t.ar)]) expect(value.trim().length).toBeGreaterThan(0);
      for (const value of Object.values(t.ar)) expect(value, "arabe attendu").toMatch(/[؀-ۿ]|^[A-Za-z0-9 .]+$/);
    }
  });

  it("chaque champ textuel des projets créés ou modifiés est traduit", () => {
    const fields = ["title", "subtitle", "summary", "context", "overview", "architecture", "results", "problem", "solution", "role"];
    for (const p of NEW_PROJECTS) {
      const t = TRANSLATIONS.find((x) => x.ref.entity === "project" && x.ref.slug === p.slug);
      expect(t, p.slug).toBeDefined();
      for (const field of fields) {
        if ((p as Record<string, unknown>)[field]) expect(Object.keys(t!.en), `${p.slug}.${field}`).toContain(field);
      }
      for (const feature of p.features)
        expect(TRANSLATIONS.some((x) => x.ref.entity === "projectFeature" && x.ref.slug === p.slug && x.ref.title === feature.title), feature.title).toBe(true);
      for (const metric of p.metrics)
        expect(TRANSLATIONS.some((x) => x.ref.entity === "projectMetric" && x.ref.slug === p.slug && x.ref.label === metric.label), metric.label).toBe(true);
    }
    for (const u of PROJECT_UPDATES.filter((x) => x.addFeatures || x.changes.title)) {
      const t = TRANSLATIONS.find((x) => x.ref.entity === "project" && x.ref.slug === u.slug);
      expect(t, u.slug).toBeDefined();
      for (const field of Object.keys(u.changes).filter((f) => fields.includes(f))) expect(Object.keys(t!.en), `${u.slug}.${field}`).toContain(field);
      for (const feature of u.addFeatures ?? [])
        expect(TRANSLATIONS.some((x) => x.ref.entity === "projectFeature" && x.ref.slug === u.slug && x.ref.title === feature.title)).toBe(true);
    }
  });

  it("aucune traduction en double pour une même entité", () => {
    const keys = TRANSLATIONS.map((t) => JSON.stringify(t.ref));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("Portfolio V2 — formation, profil, roadmap", () => {
  it("la formation SUP2I en 4ème année est valide et en cours", () => {
    expect(educationSchema.safeParse({ ...NEW_EDUCATION }).success).toBe(true);
    expect(NEW_EDUCATION.status).toBe("ONGOING");
    expect(NEW_EDUCATION.degree).toMatch(/4ème année/);
    expect(EDUCATION_ORDER_SHIFT.map((s) => s.order.to)).toEqual([1, 2, 3]);
  });

  it("le profil ne change que pour mentionner le cursus actuel", () => {
    expect(Object.keys(PROFILE_CHANGES)).toEqual(["bioLong"]);
    const { from, to } = PROFILE_CHANGES["bioLong"]!;
    expect(to).toContain("quatrième année du cycle ingénieur en informatique à SUP2I");
    // Tout le reste de la biographie est conservé à l'identique.
    expect(to.replace(", et actuellement étudiant en quatrième année du cycle ingénieur en informatique à SUP2I", "")).toBe(from);
    expect((profileSchema.shape as Record<string, { safeParse: (v: unknown) => { success: boolean } }>)["bioLong"]!.safeParse(to).success).toBe(true);
  });

  it("roadmap : les entrées déduites sont masquées sous condition, les nouvelles sont masquées et vides", () => {
    for (const key of ["conventions", "parking", "cabinet"]) {
      const change = ROADMAP_CHANGES.find((c) => c.key === key)!;
      expect(change.visible?.to).toBe(false);
      expect(change.onlyIfAllCompleted).toBe(true);
    }
    expect(ROADMAP_CHANGES.find((c) => c.key === "university")!.visible?.to).toBe(false);
    for (const entry of ROADMAP_NEW) expect(TARGET_INVENTORY).toContain(entry.projectSlug);
  });
});

describe("Portfolio V2 — expériences professionnelles", () => {
  it("chaque nouvelle expérience est valide selon le schéma du CMS", () => {
    for (const e of NEW_EXPERIENCES) {
      const result = experienceSchema.safeParse({
        ...e,
        workMode: e.workMode, // null = « non renseigné », accepté par le schéma
        endDate: e.endDate ?? "",
        highlights: e.highlights.map((text) => ({ text })),
      });
      expect(result.success, `${e.company} : ${JSON.stringify(result.error?.issues)}`).toBe(true);
    }
  });

  it("ordre chronologique inverse : Zullad, ALVON, puis les expériences existantes", () => {
    const final = [
      ...NEW_EXPERIENCES.map((e) => ({ company: e.company, order: e.order, start: e.startDate! })),
      { company: EXPERIENCE_ORDER_SHIFT[0]!.company, order: EXPERIENCE_ORDER_SHIFT[0]!.order.to, start: "2026-01-01" },
      { company: EXPERIENCE_ORDER_SHIFT[1]!.company, order: EXPERIENCE_ORDER_SHIFT[1]!.order.to, start: "2024-01-01" },
    ].sort((a, b) => a.order - b.order);
    expect(final.map((e) => e.company)).toEqual([
      "Zullad",
      "ALVON DIGITAL GROUP",
      "Casa Prestations — SDL de la Commune de Casablanca",
      "Exxelia Maroc",
    ]);
    // Les dates de début décroissent bien dans l'ordre d'affichage.
    for (let i = 1; i < final.length; i++) expect(final[i - 1]!.start >= final[i]!.start).toBe(true);
    expect(new Set(final.map((e) => e.order)).size).toBe(final.length);
  });

  it("cohérence avec les fiches projet : durées et contextes identiques", () => {
    const alvon = NEW_EXPERIENCES.find((e) => e.company === "ALVON DIGITAL GROUP")!;
    const zullad = NEW_EXPERIENCES.find((e) => e.company === "Zullad")!;
    const protect = NEW_PROJECTS.find((p) => p.slug === "protectassistance")!;
    const harfty = NEW_PROJECTS.find((p) => p.slug === "harfty")!;

    expect(alvon.description).toMatch(/ProtectAssistance/);
    expect(alvon.description).toMatch(/deux mois/);
    expect(protect.overview).toMatch(/stage de deux mois/);
    expect(protect.context).toBe("Stage — ALVON DIGITAL GROUP");

    expect(zullad.description).toMatch(/Harfty/);
    expect(zullad.description).toMatch(/six mois/);
    expect(harfty.overview).toMatch(/six mois effectué à distance chez Zullad/);
    expect(harfty.technologies).toEqual(zullad.technologies);
  });

  it("chaque expérience et chaque mission a ses traductions EN/AR", () => {
    for (const e of NEW_EXPERIENCES) {
      expect(TRANSLATIONS.some((t) => t.ref.entity === "experience" && t.ref.company === e.company && t.ref.role === e.role)).toBe(true);
      for (const text of e.highlights)
        expect(TRANSLATIONS.some((t) => t.ref.entity === "experienceHighlight" && t.ref.company === e.company && t.ref.text === text), text).toBe(true);
    }
  });
});

describe("Portfolio V2 — certifications", () => {
  it("exactement les trois certifications confirmées, valides selon le schéma du CMS", () => {
    expect(CERTIFICATIONS.map((c) => c.name)).toEqual([
      "CCNA — Présentation des réseaux",
      "CCNA — Commutation, routage et réseaux sans fil",
      "NDG Linux Unhatched",
    ]);
    for (const c of CERTIFICATIONS) {
      const result = certificationSchema.safeParse({ name: c.name, issuer: c.issuer, issueDate: c.issueDate, description: c.description });
      expect(result.success, `${c.name} : ${JSON.stringify(result.error?.issues)}`).toBe(true);
    }
  });

  it("organismes et dates exactement tels que fournis", () => {
    expect(CERTIFICATIONS.map((c) => [c.issuer, c.issueDate])).toEqual([
      ["Cisco Networking Academy — SUPEMIR", "2025-04-30"],
      ["Cisco Networking Academy", "2025-02-13"],
      ["Cisco Networking Academy — NDG", "2023-12-14"],
    ]);
  });

  it("triées de la plus récente à la plus ancienne", () => {
    const sorted = [...CERTIFICATIONS].sort((a, b) => a.order - b.order);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i - 1]!.issueDate > sorted[i]!.issueDate).toBe(true);
    expect(sorted.map((c) => c.order)).toEqual([0, 1, 2]);
  });

  it("aucun identifiant, expiration, lien, image ni justificatif inventé", () => {
    for (const c of CERTIFICATIONS) {
      for (const key of ["credentialId", "credentialUrl", "expiryDate", "imageId", "fileUrl"]) expect(c).not.toHaveProperty(key);
    }
    expect(JSON.stringify(CERTIFICATIONS)).not.toMatch(/https?:\/\//);
  });

  it("aucune prétention à la certification professionnelle CCNA complète", () => {
    const texts = JSON.stringify([CERTIFICATIONS, TRANSLATIONS.filter((t) => t.ref.entity === "certification")]);
    expect(texts).not.toMatch(/certifi(é|ed|cation) CCNA|CCNA certifi|CCNA (complète|complete)|professional certification/i);
    for (const c of CERTIFICATIONS) expect(c.issuer).toMatch(/^Cisco Networking Academy/);
  });

  it("traductions EN/AR : titres et descriptions fournis ; titre NDG identique dans les trois langues", () => {
    const tr = (name: string) => TRANSLATIONS.find((t) => t.ref.entity === "certification" && t.ref.name === name)!;
    expect(tr("CCNA — Présentation des réseaux").en).toEqual({
      name: "CCNA — Introduction to Networks",
      description: "Training in networking fundamentals, communication protocols and IP addressing.",
    });
    expect(tr("CCNA — Présentation des réseaux").ar.name).toBe("CCNA — مقدمة في الشبكات");
    expect(tr("CCNA — Commutation, routage et réseaux sans fil").en.name).toBe("CCNA — Switching, Routing, and Wireless Essentials");
    expect(tr("CCNA — Commutation, routage et réseaux sans fil").ar.name).toBe("CCNA — أساسيات التحويل والتوجيه والشبكات اللاسلكية");
    expect(Object.keys(tr("NDG Linux Unhatched").en)).toEqual(["description"]);
    for (const c of CERTIFICATIONS) {
      expect(tr(c.name).ref).toEqual({ entity: "certification", name: c.name, issuer: c.issuer });
      expect(tr(c.name).en.description).toBeTruthy();
      expect(tr(c.name).ar.description).toMatch(/[؀-ۿ]/);
    }
  });
});

describe("Portfolio V2 — icônes", () => {
  it("toutes les icônes utilisées existent dans lucide-react", () => {
    const icons = [
      ...NEW_PROJECTS.flatMap((p) => [...p.features, ...p.metrics].map((x) => x.iconKey)),
      ...PROJECT_UPDATES.flatMap((u) => [...(u.addFeatures ?? []), ...(u.addMetrics ?? [])].map((x) => x.iconKey)),
    ].filter((name): name is string => Boolean(name));
    const lib = Lucide as unknown as Record<string, unknown>;
    for (const name of icons) expect(lib[name], name).toBeDefined();
  });
});

describe("Portfolio V2 — étapes Roadmap confirmées par le propriétaire (06/12/2026)", () => {
  const plan = (key: string) => {
    const found = ROADMAP_STAGE_PLANS.find((entry) => entry.key === key);
    if (!found) throw new Error(`plan absent : ${key}`);
    return found;
  };

  const CONFIRMED: Record<string, Record<string, string>> = {
    barbrly: { uml: "COMPLETED" },
    harfty: { spec: "COMPLETED", uml: "COMPLETED" },
    cabinet: { spec: "COMPLETED", uml: "COMPLETED", tests: "IN_PROGRESS" },
  };

  it("les six décisions sont reportées telles quelles dans le plan de synchronisation", () => {
    for (const [key, stages] of Object.entries(CONFIRMED)) {
      expect(plan(key).ownerConfirmed).toEqual(stages);
      for (const [stage, status] of Object.entries(stages)) {
        expect((plan(key).stages.to as Record<string, string>)[stage]).toBe(status);
      }
    }
  });

  it("toutes les autres étapes sont identiques au plan précédent", () => {
    for (const [key, stages] of Object.entries(CONFIRMED)) {
      const previous = plan(key).stages.alsoFrom?.[0];
      expect(previous).toBeDefined();
      for (const [stage, status] of Object.entries(plan(key).stages.to)) {
        if (stage in stages) continue;
        expect(status, `${key}.${stage}`).toBe((previous as Record<string, string> | undefined)?.[stage]);
      }
    }
  });

  it("les trois projets restent « En développement »", () => {
    for (const key of Object.keys(CONFIRMED)) {
      const project = roadmapFromDatabase({
        key,
        name: key,
        techs: [],
        project: null,
        stages: Object.entries(plan(key).stages.to).map(([stage, status]) => ({
          stage,
          status,
          description: null,
          startedAt: null,
          completedAt: null,
        })),
      });
      expect(projectPhase(project), key).toBe("development");
    }
  });

  it("l'état d'origine en production reste la seule autre valeur acceptée (sinon CONFLIT)", () => {
    expect(plan("barbrly").stages.from).toBe("none");
    expect(plan("harfty").stages.from).toBe("none");
    expect(Object.values(plan("cabinet").stages.from as Record<string, string>).every((s) => s === "COMPLETED")).toBe(true);
  });
});
