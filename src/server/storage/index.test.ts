import { afterEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({
  env: { STORAGE_PROVIDER: "cloudinary", NODE_ENV: "test" },
  isCloudinaryConfigured: false,
}));
const database = vi.hoisted(() => ({ media: { create: vi.fn(), findUnique: vi.fn(), delete: vi.fn() } }));
vi.mock("@/server/db", () => ({ db: database }));
vi.mock("@/server/guards", () => ({
  getCurrentUser: async () => ({ role: "ADMIN" }),
  requirePermissionOrThrow: async () => undefined,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => config);
vi.mock("./cloudinary", () => ({ cloudinaryProvider: { name: "cloudinary" } }));
vi.mock("./local", () => ({ localProvider: { name: "local" } }));

import { getStorage, getStorageStatus } from "./index";
import { POST } from "@/app/api/upload/route";
import { deleteMediaAction } from "@/server/actions/media.actions";

afterEach(() => {
  vi.unstubAllEnvs();
  config.isCloudinaryConfigured = false;
  config.env.STORAGE_PROVIDER = "cloudinary";
  config.env.NODE_ENV = "test";
  vi.clearAllMocks();
});

describe("storage selection", () => {
  it.each([false, true])("disables Preview storage even with credentials configured=%s", (configured) => {
    config.isCloudinaryConfigured = configured;
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(getStorage()).toBeNull();
    expect(getStorageStatus()).toMatchObject({ active: null, degraded: true });
  });

  it("disables fallback on Vercel production", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(getStorage()).toBeNull();
    config.isCloudinaryConfigured = true;
    expect(getStorage()?.name).toBe("cloudinary");
  });

  it("preserves the local development fallback", () => {
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("VERCEL_ENV", undefined);
    expect(getStorage()?.name).toBe("local");
  });

  it("blocks uploads and deletions in Preview before any media database operation", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const request = new Request("http://localhost/api/upload", { method: "POST" });
    const formData = vi.spyOn(request, "formData");
    expect((await POST(request)).status).toBe(503);
    expect(await deleteMediaAction("existing-cloudinary-media")).toMatchObject({ ok: false });
    expect(formData).not.toHaveBeenCalled();
    expect(database.media.create).not.toHaveBeenCalled();
    expect(database.media.findUnique).not.toHaveBeenCalled();
    expect(database.media.delete).not.toHaveBeenCalled();
  });

  it("disables incomplete Cloudinary in a production build without Vercel metadata", () => {
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("VERCEL_ENV", undefined);
    config.env.NODE_ENV = "production";
    expect(getStorage()).toBeNull();
  });
});
