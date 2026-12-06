import { describe, expect, it } from "vitest";

import { projectContactHref, readSubjectParam, SUBJECT_MAX_LENGTH } from "@/lib/contact-subject";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

describe("projectContactHref — lien « En savoir plus — Me contacter »", () => {
  it("mène à la section Contact existante de l'accueil, dans la langue de la page", () => {
    const href = projectContactHref("fr", "Parking Management RFID", "Projet : {title}");
    expect(href.startsWith("/fr?")).toBe(true);
    expect(href.endsWith("#contact")).toBe(true);
  });

  it("préremplit le sujet avec le nom du projet, encodé (aller-retour exact)", () => {
    const title = "Convention Management — Casa Prestations";
    const href = projectContactHref("en", title, "Project: {title}");
    const search = href.slice(href.indexOf("?"), href.indexOf("#"));
    expect(readSubjectParam(search)).toBe(`Project: ${title}`);
  });

  it("fonctionne avec un titre arabe (RTL)", () => {
    const href = projectContactHref("ar", "بارك", "مشروع: {title}");
    expect(href.startsWith("/ar?")).toBe(true);
    expect(readSubjectParam(href.slice(href.indexOf("?"), href.indexOf("#")))).toBe("مشروع: بارك");
  });

  it("les trois langues fournissent le libellé demandé et un modèle de sujet avec {title}", () => {
    expect(fr.caseStudy.learnMore).toBe("En savoir plus — Me contacter");
    expect(en.caseStudy.learnMore).toBe("Learn more — Contact me");
    expect(ar.caseStudy.learnMore).toBe("لمعرفة المزيد — تواصل معي");
    for (const dictionary of [fr, en, ar]) expect(dictionary.caseStudy.contactSubject).toContain("{title}");
  });
});

describe("readSubjectParam — lecture prudente de l'URL", () => {
  it("absent ou vide → null (le champ reste vierge)", () => {
    expect(readSubjectParam("")).toBeNull();
    expect(readSubjectParam("?subject=")).toBeNull();
    expect(readSubjectParam("?subject=%20%20")).toBeNull();
    expect(readSubjectParam("?other=1")).toBeNull();
  });

  it("borne la longueur à la limite du schéma de contact", () => {
    const long = "x".repeat(500);
    expect(readSubjectParam(`?subject=${long}`)).toHaveLength(SUBJECT_MAX_LENGTH);
  });

  it("neutralise les caractères de contrôle et compacte les espaces", () => {
    expect(readSubjectParam("?subject=A%0D%0ABcc%3A%20x%00%09y")).toBe("A Bcc: x y");
  });

  it("le balisage reste du texte brut (jamais interprété)", () => {
    expect(readSubjectParam("?subject=%3Cscript%3E")).toBe("<script>");
  });
});
