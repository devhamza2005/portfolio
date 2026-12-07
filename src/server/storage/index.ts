import "server-only";

import { env, isCloudinaryConfigured } from "@/lib/env";
import { cloudinaryProvider } from "./cloudinary";
import { localProvider } from "./local";
import type { StorageProvider } from "./types";

export type { StorageProvider, StoredFile, UploadOptions } from "./types";

/**
 * Sélection du fournisseur de stockage — unique point de bascule.
 *
 * Sur Vercel, seules les écritures Cloudinary de production sont disponibles.
 * Le repli sur disque reste réservé aux installations hors Vercel.
 */
export function getStorage(): StorageProvider | null {
  if (process.env.VERCEL_ENV === "preview") return null;
  if (process.env.VERCEL === "1") {
    return process.env.VERCEL_ENV === "production" && isCloudinaryConfigured
      ? cloudinaryProvider
      : null;
  }
  if (env.STORAGE_PROVIDER === "cloudinary") {
    if (isCloudinaryConfigured) return cloudinaryProvider;
    return env.NODE_ENV === "production" ? null : localProvider;
  }
  return localProvider;
}

/** Indique au back-office quel fournisseur est réellement actif. */
export function getStorageStatus() {
  const requested = env.STORAGE_PROVIDER;
  const active = getStorage()?.name ?? null;
  return {
    requested,
    active,
    degraded: requested !== active,
  };
}

/** Correspondance avec l'enum Prisma `MediaProvider`. */
export function toMediaProvider(name: StorageProvider["name"]): "CLOUDINARY" | "LOCAL" {
  return name === "cloudinary" ? "CLOUDINARY" : "LOCAL";
}
