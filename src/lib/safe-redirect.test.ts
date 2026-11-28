import { describe, expect, it } from "vitest";

import { safeInternalPath } from "@/lib/safe-redirect";

describe("safeInternalPath — protection contre les redirections ouvertes", () => {
  it("accepte les chemins internes", () => {
    expect(safeInternalPath("/admin/projects", "/admin")).toBe("/admin/projects");
    expect(safeInternalPath("/admin?tab=1#x", "/admin")).toBe("/admin?tab=1#x");
  });

  it.each([
    ["URL absolue", "https://evil.example"],
    ["protocole-relative", "//evil.example"],
    ["antislash", "/\\evil.example"],
    ["antislash en tête", "\\\\evil.example"],
    ["tabulation", "/\t/evil.example"],
    ["retour à la ligne", "/\n/evil.example"],
    ["javascript:", "javascript:alert(1)"],
    ["vide", ""],
  ])("refuse : %s", (_label, value) => {
    expect(safeInternalPath(value, "/admin")).toBe("/admin");
  });

  it("refuse une valeur qui n'est pas une chaîne", () => {
    expect(safeInternalPath(null, "/admin")).toBe("/admin");
    expect(safeInternalPath(new File([], "x"), "/admin")).toBe("/admin");
  });
});
