import { describe, expect, it } from "vitest";

import { getClientIp } from "@/lib/rate-limit/client-ip";

const h = (init: Record<string, string>) => new Headers(init);

describe("getClientIp", () => {
  it("préfère l'en-tête posé par l'edge Vercel", () => {
    expect(
      getClientIp(h({ "x-vercel-forwarded-for": "203.0.113.1", "x-forwarded-for": "10.0.0.1" })),
    ).toBe("203.0.113.1");
  });

  it("prend la première entrée de x-forwarded-for", () => {
    expect(getClientIp(h({ "x-forwarded-for": " 198.51.100.2 , 10.0.0.1" }))).toBe("198.51.100.2");
  });

  it("se replie sur x-real-ip puis sur « unknown »", () => {
    expect(getClientIp(h({ "x-real-ip": "192.0.2.3" }))).toBe("192.0.2.3");
    expect(getClientIp(h({}))).toBe("unknown");
    expect(getClientIp(h({ "x-forwarded-for": " , " }))).toBe("unknown");
  });

  it("borne la longueur d'un en-tête démesuré", () => {
    expect(getClientIp(h({ "x-forwarded-for": "a".repeat(5000) }))).toHaveLength(64);
  });
});
