"use client";

import { BadgeCheck, Download, ExternalLink, Eye, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { ImageZoom, type ImageZoomLabels } from "@/components/certifications/image-zoom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DownloadLink } from "@/components/ui/download-link";
import { cn } from "@/lib/utils";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  CONSULTATION D'UN CERTIFICAT — bouton + modale
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Toutes les données viennent du CMS, préparées par le composant serveur
 * `Certifications` (dates déjà formatées dans la langue de la page) : ce
 * composant client ne reçoit que des chaînes sérialisables.
 *
 * ── Accessibilité (Radix Dialog) ───────────────────────────────────────────
 *
 * Focus capturé dans la modale, Échap et clic sur l'arrière-plan ferment,
 * le focus revient sur le bouton « Voir le certificat », et le défilement de
 * la page est bloqué tant que la modale est ouverte. Le titre et l'organisme
 * sont reliés à la modale (`aria-labelledby` / `aria-describedby`).
 *
 * ── Performances ───────────────────────────────────────────────────────────
 *
 * Le contenu de la modale n'est monté qu'à l'ouverture : l'image haute
 * résolution n'est donc jamais téléchargée par un visiteur qui ne l'ouvre pas.
 *
 * ── RTL ────────────────────────────────────────────────────────────────────
 *
 * Propriétés logiques (`end-*`, `ps-*`…) : la mise en page suit le sens de la
 * langue. Le cadre de l'image reste en `dir="ltr"` : un certificat se lit
 * dans son propre sens.
 */

export type CertificateViewData = {
  id: string;
  name: string;
  issuer: string;
  description: string | null;
  /** Date d'obtention complète, déjà formatée (« 30 avril 2025 »). */
  issuedOn: string | null;
  /** Date d'expiration déjà formatée — uniquement si renseignée. */
  expiresOn: string | null;
  expired: boolean;
  credentialId: string | null;
  credentialUrl: string | null;
  fileUrl: string | null;
  image: { url: string; alt: string } | null;
};

export type CertificateViewerLabels = ImageZoomLabels & {
  view: string;
  download: string;
  close: string;
  issuedOn: string;
  expiresOn: string;
  expired: string;
  credentialId: string;
  verify: string;
  noImage: string;
};

export function CertificateViewer({
  certification,
  labels,
  locale,
}: {
  certification: CertificateViewData;
  labels: CertificateViewerLabels;
  locale: string;
}) {
  const { name, issuer, description, issuedOn, expiresOn, expired, credentialId, credentialUrl, fileUrl, image } =
    certification;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="secondary" size="sm" className="h-8 gap-1.5 px-3 text-xs">
          <Eye className="size-3.5" aria-hidden />
          {labels.view}
        </Button>
      </DialogTrigger>

      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          data-testid="certificate-dialog"
          className={cn(
            "bg-surface border-border fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
            "w-[calc(100vw-1.5rem)] max-w-6xl max-h-[calc(100dvh-1.5rem)] overflow-x-hidden overflow-y-auto",
            "rounded-[var(--radius-lg)] border p-4 shadow-[var(--shadow-xl)] sm:p-6",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
            "duration-200 focus:outline-none",
          )}
        >
          <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:gap-6">
            {/* ── Certificat ─────────────────────────────────────────────── */}
            <div className="h-[52dvh] min-w-0 sm:h-[58dvh] md:h-[min(72dvh,46rem)]">
              {image ? (
                <ImageZoom src={image.url} alt={image.alt || name} locale={locale} labels={labels} />
              ) : (
                <div
                  data-testid="certificate-no-image"
                  className="bg-elevated border-border text-subtle flex h-full flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-dashed p-6 text-center"
                >
                  <span className="bg-brand-soft text-brand grid size-14 place-items-center rounded-full">
                    <BadgeCheck className="size-6" aria-hidden />
                  </span>
                  <p className="max-w-xs text-sm">{labels.noImage}</p>
                </div>
              )}
            </div>

            {/* ── Détails ────────────────────────────────────────────────── */}
            <div className="flex min-w-0 flex-col pe-0 md:pe-2">
              <DialogTitle className="font-display pe-10 text-lg leading-snug font-semibold break-words sm:text-xl">
                {name}
              </DialogTitle>
              <DialogPrimitive.Description className="text-brand mt-1 text-sm font-medium break-words">
                {issuer}
              </DialogPrimitive.Description>

              <dl className="border-border mt-5 space-y-3 border-t pt-5 text-sm">
                {issuedOn ? <Detail label={labels.issuedOn} value={issuedOn} /> : null}
                {expiresOn ? (
                  <Detail
                    label={labels.expiresOn}
                    value={
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {expiresOn}
                        {expired ? (
                          <Badge variant="warning" size="sm">
                            {labels.expired}
                          </Badge>
                        ) : null}
                      </span>
                    }
                  />
                ) : null}
                {credentialId ? (
                  <Detail label={labels.credentialId} value={<span className="font-mono break-all">{credentialId}</span>} />
                ) : null}
              </dl>

              {description ? (
                <p className="text-muted mt-5 text-sm leading-relaxed whitespace-pre-line break-words">
                  {description}
                </p>
              ) : null}

              {fileUrl || credentialUrl ? (
                <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap md:mt-auto md:flex-col md:pt-6 lg:flex-row">
                  {fileUrl ? (
                    <Button asChild variant="primary" size="sm">
                      <DownloadLink href={fileUrl} data-testid="certificate-download">
                        <Download className="size-4" aria-hidden />
                        {labels.download}
                      </DownloadLink>
                    </Button>
                  ) : null}
                  {credentialUrl ? (
                    <Button asChild variant="outline" size="sm">
                      <a href={credentialUrl} target="_blank" rel="noreferrer noopener" data-testid="certificate-verify">
                        {labels.verify}
                        <ExternalLink className="size-4" aria-hidden />
                      </a>
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <DialogPrimitive.Close
            className="text-subtle hover:bg-elevated hover:text-foreground focus-visible:ring-ring bg-surface/80 absolute end-3 top-3 rounded-[var(--radius-sm)] p-2 backdrop-blur transition-colors focus-visible:ring-2 focus-visible:outline-none sm:end-4 sm:top-4"
            aria-label={labels.close}
            data-testid="certificate-close"
          >
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-3">
      <dt className="text-subtle font-mono text-[0.6875rem] tracking-[0.12em] uppercase">{label}</dt>
      <dd className="text-foreground min-w-0 break-words">{value}</dd>
    </div>
  );
}
