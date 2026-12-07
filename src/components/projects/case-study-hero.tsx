import { ArrowLeft, ExternalLink, FileText, Mail } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Icon } from "@/components/admin/icon";
import { GithubIcon } from "@/components/brand/brand-icons";
import { AuroraBackground } from "@/components/layout/aurora-background";
import { Reveal } from "@/components/motion/reveal";
import { TextReveal } from "@/components/motion/text-reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { projectContactHref } from "@/lib/contact-subject";
import { formatYearRange } from "@/lib/dates";
import { localizedPath, type Locale } from "@/lib/i18n/config";
import { interpolate } from "@/lib/i18n/format";
import type { ProjectDetail } from "@/server/queries/portfolio";

/** La couleur du badge est une décision de design : elle ne se traduit pas. */
const STATUS_VARIANT: Record<string, "success" | "warning" | "brand" | "default"> = {
  COMPLETED: "success",
  IN_PROGRESS: "warning",
  MAINTAINED: "brand",
  ARCHIVED: "default",
};

type CaseStudyMessages = {
  backToProjects: string;
  viewDemo: string;
  viewCode: string;
  newWindow: string;
  documentation: string;
  /** « En savoir plus — Me contacter » et modèle du sujet prérempli (`{title}`). */
  learnMore: string;
  contactSubject: string;
  meta: { role: string; client: string; team: string; teamValue: string; period: string };
};

/**
 * En-tête d'une étude de cas.
 *
 * Les méta-informations (rôle, équipe, client, période) ne sont affichées que
 * si elles existent : sur les sept projets du portfolio, aucune ne les a
 * toutes. La grille s'adapte au nombre réel d'entrées.
 */
export function CaseStudyHero({
  project,
  locale,
  t,
  status: STATUS_LABEL,
}: {
  project: ProjectDetail;
  locale: Locale;
  t: CaseStudyMessages;
  /** Libellés de ProjectStatus, indexés par valeur d'énumération Prisma. */
  status: Record<string, string>;
  /** Accepté pour l'homogénéité des appels ; la période est ici annuelle. */
  todayLabel?: string;
}) {
  const statusLabel = STATUS_LABEL[project.status];
  const statusVariant = STATUS_VARIANT[project.status];
  const period = formatYearRange(project.startDate, project.endDate, locale);

  const meta = [
    project.role && { label: t.meta.role, value: project.role, icon: "UserRound" },
    project.client && { label: t.meta.client, value: project.client, icon: "Building2" },
    project.teamSize && {
      label: t.meta.team,
      value: interpolate(t.meta.teamValue, { count: project.teamSize }),
      icon: "Users",
    },
    (period || project.year) && {
      label: t.meta.period,
      value: period || String(project.year),
      icon: "CalendarDays",
    },
  ].filter(Boolean) as { label: string; value: string; icon: string }[];

  return (
    <section className="relative overflow-hidden pt-28 pb-12 sm:pt-32">
      <AuroraBackground />

      <div className="container-content relative">
        <Reveal>
          <Link
            href={localizedPath(locale, "/projects")}
            className="text-muted hover:text-foreground mb-8 inline-flex items-center gap-2 text-sm transition-colors"
          >
            <ArrowLeft className="size-4 rtl:-scale-x-100" />
            {t.backToProjects}
          </Link>
        </Reveal>

        <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
          <div>
            <Reveal className="mb-5 flex flex-wrap items-center gap-2">
              {project.category ? (
                <Badge variant="brand" size="md">
                  {project.category.iconKey ? <Icon name={project.category.iconKey} /> : null}
                  {project.category.name}
                </Badge>
              ) : null}
              {statusLabel ? (
                <Badge variant={statusVariant} size="md">
                  {statusLabel}
                </Badge>
              ) : null}
              {project.context ? (
                <Badge variant="outline" size="md">
                  {project.context}
                </Badge>
              ) : null}
            </Reveal>

            <h1 className="text-display-lg font-display">
              <TextReveal text={project.title} className="text-gradient block" />
            </h1>

            {project.subtitle ? (
              <Reveal delay={0.3}>
                <p className="text-brand mt-3 text-base font-medium sm:text-lg">
                  {project.subtitle}
                </p>
              </Reveal>
            ) : null}

            <Reveal delay={0.4}>
              <p className="text-muted mt-5 max-w-2xl leading-relaxed">{project.summary}</p>
            </Reveal>

            {/*
              Les liens externes quittent le site dans un nouvel onglet. La
              mention « nouvelle fenêtre » est réservée aux lecteurs d'écran : à
              la souris le changement est visible, au clavier il ne l'est pas.
              Le dernier bouton, toujours présent, invite à demander plus de
              détails via le formulaire de contact (sujet prérempli).
            */}
            <Reveal delay={0.5} className="mt-7 flex flex-wrap items-center gap-3">
              {project.demoUrl ? (
                <Button asChild size="md">
                  <a href={project.demoUrl} target="_blank" rel="noreferrer noopener">
                    <ExternalLink />
                    {t.viewDemo}
                    <span className="sr-only">{t.newWindow}</span>
                  </a>
                </Button>
              ) : null}
              {project.repoUrl ? (
                <Button asChild size="md" variant="secondary">
                  <a href={project.repoUrl} target="_blank" rel="noreferrer noopener">
                    <GithubIcon className="size-4" />
                    {t.viewCode}
                    <span className="sr-only">{t.newWindow}</span>
                  </a>
                </Button>
              ) : null}
              {project.docUrl ? (
                <Button asChild size="md" variant="ghost">
                  <a href={project.docUrl} target="_blank" rel="noreferrer noopener">
                    <FileText />
                    {t.documentation}
                    <span className="sr-only">{t.newWindow}</span>
                  </a>
                </Button>
              ) : null}
              <Button asChild size="md" variant="outline">
                <Link href={projectContactHref(locale, project.title, t.contactSubject)}>
                  <Mail />
                  {t.learnMore}
                </Link>
              </Button>
            </Reveal>
          </div>

          {/* Visuel : couverture si elle existe, sinon fiche d'identité du projet */}
          <Reveal delay={0.2}>
            {project.cover ? (
              <div className="border-gradient bg-elevated relative aspect-[4/3] overflow-hidden rounded-[var(--radius-xl)]">
                <Image
                  src={project.cover.url}
                  alt={project.cover.alt || project.title}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                  priority
                />
              </div>
            ) : meta.length > 0 ? (
              <dl className="glass grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-xl)]">
                {meta.map((item) => (
                  <div key={item.label} className="bg-surface/40 p-5">
                    <dt className="text-subtle flex items-center gap-1.5 font-mono text-[0.625rem] tracking-[0.15em] uppercase">
                      <Icon name={item.icon} className="size-3" />
                      {item.label}
                    </dt>
                    <dd className="mt-1.5 text-sm leading-snug font-medium">{item.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </Reveal>
        </div>

        {/* Méta-informations sous le titre quand une couverture occupe la colonne droite */}
        {project.cover && meta.length > 0 ? (
          <Reveal delay={0.3}>
            <dl className="border-border mt-10 grid gap-6 border-t pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {meta.map((item) => (
                <div key={item.label}>
                  <dt className="text-subtle flex items-center gap-1.5 font-mono text-[0.625rem] tracking-[0.15em] uppercase">
                    <Icon name={item.icon} className="size-3" />
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium">{item.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
