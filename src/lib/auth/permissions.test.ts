import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { can, PERMISSIONS, resourcePermission, type Permission } from "@/lib/auth/permissions";
import { getResource } from "@/resources";

/** Matrice validée (FIX-04, option A). Toute évolution doit passer par ici. */
const EXPECTED: Record<Permission, { ADMIN: boolean; EDITOR: boolean }> = {
  "dashboard.view": { ADMIN: true, EDITOR: true },
  "content.manage": { ADMIN: true, EDITOR: true },
  "translations.manage": { ADMIN: true, EDITOR: true },
  "media.upload": { ADMIN: true, EDITOR: true },
  "media.update": { ADMIN: true, EDITOR: true },
  "media.delete": { ADMIN: true, EDITOR: false },
  "messages.manage": { ADMIN: true, EDITOR: false },
  "profile.manage": { ADMIN: true, EDITOR: false },
  "users.manage": { ADMIN: true, EDITOR: false },
};

describe("RBAC — matrice des permissions", () => {
  it("couvre exactement les permissions déclarées", () => {
    expect(Object.keys(EXPECTED).sort()).toEqual([...PERMISSIONS].sort());
  });

  for (const permission of PERMISSIONS) {
    it(`${permission} : ADMIN=${EXPECTED[permission].ADMIN}, EDITOR=${EXPECTED[permission].EDITOR}`, () => {
      expect(can("ADMIN", permission)).toBe(EXPECTED[permission].ADMIN);
      expect(can("EDITOR", permission)).toBe(EXPECTED[permission].EDITOR);
    });
  }

  it.each([undefined, null, "", "admin", "SUPERADMIN", "ADMIN ", 1, {}])(
    "refuse tout à un rôle inconnu ou forgé : %j",
    (role) => {
      for (const permission of PERMISSIONS) expect(can(role, permission)).toBe(false);
    },
  );
});

describe("RBAC — ressources CRUD génériques", () => {
  it("le profil et les messages exigent des permissions réservées à ADMIN", () => {
    expect(resourcePermission("profile")).toBe("profile.manage");
    expect(resourcePermission("messages")).toBe("messages.manage");
    expect(can("EDITOR", resourcePermission("profile"))).toBe(false);
    expect(can("EDITOR", resourcePermission("messages"))).toBe(false);
  });

  it.each(["projects", "experiences", "education", "certifications", "technologies", "skills"])(
    "le contenu public (%s) reste éditable par EDITOR",
    (key) => {
      expect(getResource(key).key).toBe(key);
      expect(can("EDITOR", resourcePermission(key))).toBe(true);
    },
  );

  it("aucune ressource générique n'expose la table des utilisateurs (pas d'élévation de rôle)", () => {
    const dir = join(process.cwd(), "src", "resources");
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".resource.ts"))) {
      const source = readFileSync(join(dir, file), "utf8");
      expect(source, file).not.toMatch(/model:\s*"user"/);
    }
    expect(() => getResource("users")).toThrow();
  });
});

describe("RBAC — chaque Server Action vérifie une permission", () => {
  /**
   * Garde-fou statique : toute fonction exportée d'un fichier "use server"
   * du back-office doit appeler `requirePermissionOrThrow` (ou en hériter via
   * un appel explicite). Une nouvelle action sans garde fait échouer ce test.
   */
  const ACTIONS_DIR = join(process.cwd(), "src", "server", "actions");
  const PUBLIC_ACTIONS = new Set(["loginAction", "logoutAction", "sendContactMessage"]);

  for (const file of readdirSync(ACTIONS_DIR).filter((name) => name.endsWith(".ts"))) {
    const source = readFileSync(join(ACTIONS_DIR, file), "utf8");
    if (!source.startsWith('"use server"')) continue;

    const bodies = source.split(/^export async function /m).slice(1);
    for (const body of bodies) {
      const name = body.slice(0, body.indexOf("("));
      if (PUBLIC_ACTIONS.has(name)) continue;
      it(`${file} › ${name}`, () => {
        expect(body).toMatch(/await requirePermissionOrThrow\(/);
      });
    }
  }
});
