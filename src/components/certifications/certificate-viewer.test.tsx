// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CertificateViewer,
  type CertificateViewData,
  type CertificateViewerLabels,
} from "@/components/certifications/certificate-viewer";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Libellés tels que la section les construit, depuis les vrais dictionnaires. */
const labelsFrom = (dict: typeof fr): CertificateViewerLabels => {
  const c = dict.certifications;
  return {
    view: c.view,
    download: c.download,
    close: c.close,
    issuedOn: c.issuedOn,
    expiresOn: c.expiresOn,
    expired: c.expired,
    credentialId: c.credentialId,
    verify: c.verify,
    noImage: c.noImage,
    zoomIn: c.zoomIn,
    zoomOut: c.zoomOut,
    resetZoom: c.resetZoom,
    zoomLevel: c.zoomLevel,
    viewerHint: c.viewerHint,
    imageError: c.imageError,
  };
};
const FR = labelsFrom(fr);

const CCNA: CertificateViewData = {
  id: "c1",
  name: "CCNA — Présentation des réseaux",
  issuer: "Cisco Networking Academy — SUPEMIR",
  description: "Formation aux fondamentaux des réseaux informatiques.",
  issuedOn: "30 avril 2025",
  expiresOn: null,
  expired: false,
  credentialId: null,
  credentialUrl: null,
  fileUrl: "/uploads/general/certif-ccna1.pdf",
  image: { url: "/uploads/general/ccna-introduction.png", alt: "Certificat CCNA" },
};

const LINUX: CertificateViewData = {
  id: "c3",
  name: "NDG Linux Unhatched",
  issuer: "Cisco Networking Academy — NDG",
  description: "Formation d'introduction au système Linux.",
  issuedOn: "14 décembre 2023",
  expiresOn: null,
  expired: false,
  credentialId: null,
  credentialUrl: null,
  fileUrl: null,
  image: null,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.innerHTML = "";
});

const render = (ui: React.ReactNode) => act(async () => root.render(ui));
const flush = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
const click = async (element: Element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
};
const key = async (target: EventTarget, keyName: string, init: KeyboardEventInit = {}) => {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key: keyName, bubbles: true, cancelable: true, ...init }));
  });
};
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const trigger = (name = FR.view) =>
  [...document.querySelectorAll("button")].find((button) => button.textContent?.includes(name))!;

async function openViewer(data: CertificateViewData = CCNA, labels = FR, locale = "fr") {
  await render(<CertificateViewer certification={data} labels={labels} locale={locale} />);
  await click(trigger(labels.view));
  await flush();
}

/** Simule la fin du chargement de l'image (happy-dom ne télécharge rien). */
async function loadImage() {
  const image = dialog()!.querySelector("img")!;
  await act(async () => {
    image.dispatchEvent(new Event("load"));
  });
  await flush();
}

describe("CertificateViewer — bouton", () => {
  it.each([
    ["fr", labelsFrom(fr), "Voir le certificat"],
    ["en", labelsFrom(en as typeof fr), "View certificate"],
    ["ar", labelsFrom(ar as typeof fr), "عرض الشهادة"],
  ])("libellé %s et icône Eye", async (locale, labels, text) => {
    await render(<CertificateViewer certification={CCNA} labels={labels} locale={locale} />);
    const button = trigger(text);
    expect(button).toBeDefined();
    expect(button.querySelector("svg")?.getAttribute("class")).toMatch(/lucide-eye/);
  });

  it("aucune image haute résolution chargée avant l'ouverture", async () => {
    await render(<CertificateViewer certification={CCNA} labels={FR} locale="fr" />);
    expect(document.querySelector("img")).toBeNull();
    expect(dialog()).toBeNull();
  });
});

describe("CertificateViewer — ouverture et contenu", () => {
  it("ouvre une modale accessible avec les informations de la certification", async () => {
    await openViewer();
    const modal = dialog()!;
    expect(modal).not.toBeNull();
    // Titre et organisme reliés à la modale.
    expect(document.getElementById(modal.getAttribute("aria-labelledby")!)?.textContent).toBe(CCNA.name);
    expect(document.getElementById(modal.getAttribute("aria-describedby")!)?.textContent).toBe(CCNA.issuer);
    expect(modal.textContent).toContain("Date d'obtention");
    expect(modal.textContent).toContain("30 avril 2025");
    expect(modal.textContent).toContain(CCNA.description);
  });

  it("affiche l'image originale, sans recadrage, une fois ouverte", async () => {
    await openViewer();
    const image = dialog()!.querySelector("img")!;
    // happy-dom résout l'URL en absolu : on vérifie le chemin du fichier original.
    expect(new URL(image.getAttribute("src")!, "http://localhost").pathname).toBe(CCNA.image!.url);
    expect(image.getAttribute("alt")).toBe("Certificat CCNA");
    expect(image.getAttribute("class")).toMatch(/object-contain/);
  });

  it("affiche un état propre sans image : aucun <img>, aucune commande de zoom", async () => {
    await openViewer(LINUX);
    const modal = dialog()!;
    expect(modal.querySelector("img")).toBeNull();
    expect(modal.querySelector('[data-testid="certificate-no-image"]')?.textContent).toContain(FR.noImage);
    expect(modal.querySelector(`[aria-label="${FR.zoomIn}"]`)).toBeNull();
  });

  it("bouton PDF présent seulement si un justificatif existe", async () => {
    await openViewer(CCNA);
    const download = dialog()!.querySelector('[data-testid="certificate-download"]')!;
    expect(download.getAttribute("href")).toBe(CCNA.fileUrl);
    expect(download.textContent).toContain("Télécharger le certificat");
    expect(download.querySelector("svg")?.getAttribute("class")).toMatch(/lucide-download/);
  });

  it("certification sans justificatif : aucun bouton de téléchargement", async () => {
    await openViewer(LINUX);
    expect(dialog()!.querySelector('[data-testid="certificate-download"]')).toBeNull();
    expect(dialog()!.textContent).not.toContain(FR.download);
  });

  it("expiration, identifiant et lien de vérification : seulement s'ils sont renseignés", async () => {
    await openViewer(CCNA);
    for (const absent of [FR.expiresOn, FR.credentialId, FR.verify]) expect(dialog()!.textContent).not.toContain(absent);
    await act(async () => root.unmount());
    root = createRoot(container);

    await openViewer({
      ...CCNA,
      expiresOn: "30 avril 2028",
      expired: false,
      credentialId: "ABC-123",
      credentialUrl: "https://example.org/verify/ABC-123",
    });
    const modal = dialog()!;
    expect(modal.textContent).toContain("30 avril 2028");
    expect(modal.textContent).toContain("ABC-123");
    const verify = modal.querySelector('[data-testid="certificate-verify"]')!;
    expect(verify.getAttribute("href")).toBe("https://example.org/verify/ABC-123");
    expect(verify.getAttribute("target")).toBe("_blank");
    expect(verify.getAttribute("rel")).toContain("noopener");
  });

  it("affiche les informations de la bonne certification parmi plusieurs", async () => {
    await render(
      <>
        <CertificateViewer certification={CCNA} labels={FR} locale="fr" />
        <CertificateViewer certification={LINUX} labels={FR} locale="fr" />
      </>,
    );
    const buttons = [...document.querySelectorAll("button")].filter((b) => b.textContent?.includes(FR.view));
    expect(buttons).toHaveLength(2);
    await click(buttons[1]!);
    await flush();
    expect(dialog()!.textContent).toContain(LINUX.name);
    expect(dialog()!.textContent).not.toContain(CCNA.name);
  });

  it.each([
    ["en", en as typeof fr, "Issue date", "Download certificate", "Close"],
    ["ar", ar as typeof fr, "تاريخ الحصول", "تحميل الشهادة", "إغلاق"],
  ])("traductions de la modale (%s)", async (locale, dict, issued, download, close) => {
    const labels = labelsFrom(dict);
    await openViewer(CCNA, labels, locale);
    const modal = dialog()!;
    expect(modal.textContent).toContain(issued);
    expect(modal.textContent).toContain(download);
    expect(modal.querySelector('[data-testid="certificate-close"]')?.getAttribute("aria-label")).toBe(close);
  });
});

describe("CertificateViewer — fermeture et clavier", () => {
  it("le focus entre dans la modale à l'ouverture", async () => {
    await openViewer();
    expect(dialog()!.contains(document.activeElement)).toBe(true);
  });

  it("bouton de fermeture : ferme et rend le focus au bouton d'origine", async () => {
    await openViewer();
    await click(dialog()!.querySelector('[data-testid="certificate-close"]')!);
    await flush();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("Échap ferme la modale et rend le focus au bouton d'origine", async () => {
    await openViewer();
    await key(document.activeElement ?? document, "Escape");
    await flush();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("clic sur l'arrière-plan : ferme la modale", async () => {
    await openViewer();
    // L'overlay Radix : un <div> ouvert, hors de la modale (le bouton déclencheur
    // porte lui aussi data-state="open", d'où le filtre sur la balise).
    const overlay = [...document.querySelectorAll<HTMLElement>('div[data-state="open"]')].find(
      (element) => element.getAttribute("role") !== "dialog" && !element.contains(dialog()) && !dialog()!.contains(element),
    )!;
    expect(overlay).toBeDefined();
    // Séquence réelle d'un clic : pointerdown puis click (Radix diffère la
    // fermeture au click qui suit le pointerdown — option deferPointerDownOutside).
    await act(async () => {
      overlay.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }));
      overlay.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    });
    await flush();
    expect(dialog()).toBeNull();
  });

  it("Tab boucle dans la modale (focus capturé)", async () => {
    await openViewer();
    await loadImage();
    const modal = dialog()!;
    const tabbables = [...modal.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')];
    const last = tabbables.at(-1)!;
    await act(async () => last.focus());
    await key(last, "Tab");
    expect(modal.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(last);
  });
});

describe("CertificateViewer — zoom", () => {
  const level = () => dialog()!.querySelector('[data-testid="zoom-level"]')!.textContent;
  const layer = () => dialog()!.querySelector<HTMLElement>('[data-testid="zoom-layer"]')!.style.transform;
  const button = (label: string) => dialog()!.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;

  it("image impossible à charger : message clair, commandes de zoom désactivées", async () => {
    await openViewer();
    const image = dialog()!.querySelector("img")!;
    await act(async () => {
      image.dispatchEvent(new Event("error"));
    });
    await flush();
    expect(dialog()!.textContent).toContain(FR.imageError);
    expect(dialog()!.querySelector("img")).toBeNull();
    for (const label of [FR.zoomIn, FR.zoomOut, FR.resetZoom]) expect(button(label).disabled).toBe(true);
  });

  it("zoom avant, arrière et réinitialisation par les boutons", async () => {
    await openViewer();
    await loadImage();
    expect(level()).toMatch(/^100\s?%$/);
    expect(button(FR.zoomOut).disabled).toBe(true);
    expect(button(FR.resetZoom).disabled).toBe(true);

    await click(button(FR.zoomIn));
    expect(level()).toMatch(/^125\s?%$/);
    expect(layer()).toContain("scale(1.25)");

    await click(button(FR.zoomIn));
    expect(level()).toMatch(/^156\s?%$/);

    await click(button(FR.zoomOut));
    expect(level()).toMatch(/^125\s?%$/);

    await click(button(FR.resetZoom));
    expect(level()).toMatch(/^100\s?%$/);
    expect(layer()).toContain("scale(1)");
  });

  it("raccourcis clavier sur le cadre : + − 0", async () => {
    await openViewer();
    await loadImage();
    const frame = dialog()!.querySelector<HTMLElement>('[data-testid="zoom-frame"]')!;
    expect(frame.getAttribute("tabindex")).toBe("0");
    await key(frame, "+");
    await key(frame, "+");
    expect(frame.dataset.scale).toBe(String(1.25 * 1.25));
    await key(frame, "-");
    expect(frame.dataset.scale).toBe("1.25");
    await key(frame, "0");
    expect(frame.dataset.scale).toBe("1");
  });

  it("pourcentage formaté selon la langue", async () => {
    await openViewer(CCNA, labelsFrom(en as typeof fr), "en");
    await loadImage();
    expect(level()).toBe("100%");
  });
});
