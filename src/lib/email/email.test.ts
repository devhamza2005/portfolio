import { describe, expect, it, vi } from "vitest";

import {
  buildContactNotification,
  escapeHtml,
  toSingleLine,
} from "@/lib/email/contact-notification";
import { notifyContactMessage, type NotifierConfig } from "@/lib/email/notifier";
import { RESEND_ENDPOINT, sendWithResend } from "@/lib/email/resend";

const MESSAGE = {
  id: "cmsg123",
  name: "Amina Benali",
  email: "amina@example.com",
  subject: "Proposition de mission",
  message: "Bonjour,\nJe souhaite discuter d'un projet Spring Boot.",
  createdAt: new Date("2026-11-28T10:30:00.000Z"),
};

const CONFIG: NotifierConfig = {
  apiKey: "re_test_key_secret",
  from: "Portfolio <contact@example.com>",
  to: "owner@example.com",
  adminUrl: "https://example.com/admin/messages",
};

describe("contenu de la notification", () => {
  it("contient nom, email, sujet, message, date et lien du back-office", () => {
    const email = buildContactNotification(MESSAGE, { adminUrl: CONFIG.adminUrl });

    expect(email.subject).toBe("Nouveau message — Amina Benali : Proposition de mission");
    for (const part of [MESSAGE.name, MESSAGE.email, MESSAGE.subject, "Spring Boot", CONFIG.adminUrl]) {
      expect(email.text).toContain(part);
      expect(email.html).toContain(part);
    }
    expect(email.text).toMatch(/Reçu le : samedi 28 novembre 2026/);
  });

  it("se passe du sujet quand il est absent", () => {
    const email = buildContactNotification({ ...MESSAGE, subject: null }, { adminUrl: "/x" });
    expect(email.subject).toBe("Nouveau message de Amina Benali");
    expect(email.text).not.toContain("Sujet");
  });

  it("échappe tout contenu du visiteur (injection HTML)", () => {
    const evil = {
      ...MESSAGE,
      name: `<img src=x onerror=alert(1)>`,
      subject: `"><script>alert('s')</script>`,
      message: `<a href="javascript:alert(1)">clic</a> & <b>gras</b>`,
    };
    const { html } = buildContactNotification(evil, { adminUrl: CONFIG.adminUrl });

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('<a href="javascript');
    expect(html).not.toContain("<b>gras</b>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp; &lt;b&gt;gras&lt;/b&gt;");
  });

  it("neutralise les retours à la ligne dans le sujet", () => {
    const { subject } = buildContactNotification(
      { ...MESSAGE, name: "Eve\r\nBcc: victim@example.com" },
      { adminUrl: "/x" },
    );
    expect(subject).not.toMatch(/[\r\n]/);
  });

  it("helpers d'échappement", () => {
    expect(escapeHtml(`<>&"'`)).toBe("&lt;&gt;&amp;&quot;&#39;");
    expect(toSingleLine("a\n\tb\u0000c   d")).toBe("a b c d");
    expect(toSingleLine("x".repeat(500), 10)).toHaveLength(10);
  });
});

describe("sendWithResend", () => {
  it("appelle l'API avec authentification, idempotence et Reply-To", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ id: "email_1" }));
    const result = await sendWithResend(
      { apiKey: "re_secret", fetch: fetchImpl as unknown as typeof fetch },
      {
        from: "a@example.com",
        to: "b@example.com",
        subject: "S",
        html: "<p>h</p>",
        text: "t",
        replyTo: "visitor@example.com",
        idempotencyKey: "contact-message-1",
      },
    );

    expect(result).toEqual({ ok: true, id: "email_1" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(url).toBe(RESEND_ENDPOINT);
    expect(headers.get("authorization")).toBe("Bearer re_secret");
    expect(headers.get("idempotency-key")).toBe("contact-message-1");
    expect(JSON.parse(String(init.body))).toMatchObject({
      to: ["b@example.com"],
      reply_to: "visitor@example.com",
    });
  });

  it("rend une erreur sans lever, et sans divulguer la clé", async () => {
    const failing = vi.fn(async () =>
      Response.json({ message: "The domain is not verified" }, { status: 403 }),
    );
    const network = vi.fn(async () => {
      throw new TypeError("fetch failed re_secret");
    });

    const a = await sendWithResend({ apiKey: "re_secret", fetch: failing as unknown as typeof fetch }, {
      from: "a@x.io", to: "b@x.io", subject: "s", html: "h", text: "t",
    });
    const b = await sendWithResend({ apiKey: "re_secret", fetch: network as unknown as typeof fetch }, {
      from: "a@x.io", to: "b@x.io", subject: "s", html: "h", text: "t",
    });

    expect(a).toEqual({ ok: false, error: "Resend a répondu HTTP 403 — The domain is not verified" });
    expect(b).toEqual({ ok: false, error: "Resend injoignable (TypeError)." });
    expect(JSON.stringify([a, b])).not.toContain("re_secret");
  });
});

describe("notifyContactMessage", () => {
  it("n'envoie rien sans configuration complète", async () => {
    const send = vi.fn();
    for (const config of [
      { ...CONFIG, apiKey: "" },
      { ...CONFIG, from: undefined },
      { ...CONFIG, to: "" },
    ]) {
      await expect(notifyContactMessage(MESSAGE, config, send)).resolves.toEqual({
        status: "skipped",
        reason: "not-configured",
      });
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("envoie au propriétaire, avec Reply-To visiteur et clé d'idempotence par message", async () => {
    const send = vi.fn(async () => ({ ok: true as const, id: "e1" }));
    await expect(notifyContactMessage(MESSAGE, CONFIG, send)).resolves.toEqual({
      status: "sent",
      id: "e1",
    });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "owner@example.com",
        from: CONFIG.from,
        replyTo: "amina@example.com",
        idempotencyKey: "contact-message-cmsg123",
      }),
    );
  });

  it("n'utilise pas un Reply-To douteux", async () => {
    const send = vi.fn<(email: { replyTo?: string }) => Promise<{ ok: true; id: null }>>(
      async () => ({ ok: true, id: null }),
    );
    await notifyContactMessage({ ...MESSAGE, email: "a@b.c>, evil@x.io" }, CONFIG, send);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ replyTo: undefined });
  });

  it("transforme une panne en résultat, jamais en exception", async () => {
    const rejected = vi.fn(async () => ({ ok: false as const, error: "HTTP 500" }));
    const thrown = vi.fn(async () => {
      throw new Error("boom");
    });
    await expect(notifyContactMessage(MESSAGE, CONFIG, rejected)).resolves.toEqual({
      status: "failed",
      error: "HTTP 500",
    });
    await expect(notifyContactMessage(MESSAGE, CONFIG, thrown)).resolves.toEqual({
      status: "failed",
      error: "boom",
    });
  });
});
