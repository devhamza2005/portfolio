import { describe, expect, it } from "vitest";

import {
  applyZoomAction,
  clampOffset,
  clampScale,
  fitSize,
  INITIAL_ZOOM,
  keyToAction,
  MAX_SCALE,
  MIN_SCALE,
  PAN_STEP,
  panBy,
  ZOOM_STEP,
  zoomAt,
} from "@/lib/zoom";

const frame = { width: 800, height: 600 };
/** Certificat paysage 2000×1414 ajusté au cadre 800×600 → 800×565,6. */
const fitted = fitSize({ width: 2000, height: 1414 }, frame);

describe("fitSize — proportions conservées, aucun recadrage", () => {
  it("ajuste en conservant le ratio d'origine", () => {
    expect(fitted.width).toBeCloseTo(800);
    expect(fitted.height).toBeCloseTo(565.6);
    expect(fitted.width / fitted.height).toBeCloseTo(2000 / 1414);
  });

  it("un document portrait est limité par la hauteur", () => {
    const portrait = fitSize({ width: 1240, height: 1754 }, frame);
    expect(portrait.height).toBeCloseTo(600);
    expect(portrait.width).toBeLessThan(frame.width);
  });

  it("dimensions inconnues : le cadre sert de référence", () => {
    expect(fitSize(null, frame)).toEqual(frame);
    expect(fitSize({ width: 0, height: 0 }, frame)).toEqual(frame);
  });
});

describe("zoom", () => {
  it("borne l'échelle entre 100 % et 500 %", () => {
    expect(clampScale(0.2)).toBe(MIN_SCALE);
    expect(clampScale(42)).toBe(MAX_SCALE);
    expect(clampScale(Number.NaN)).toBe(MIN_SCALE);
  });

  it("zoom avant puis arrière par paliers", () => {
    const zoomed = applyZoomAction(INITIAL_ZOOM, { type: "zoom-in" }, fitted, frame);
    expect(zoomed.scale).toBeCloseTo(ZOOM_STEP);
    const back = applyZoomAction(zoomed, { type: "zoom-out" }, fitted, frame);
    expect(back).toEqual(INITIAL_ZOOM);
  });

  it("ne descend jamais sous 100 % ni au-delà de 500 %", () => {
    let state = INITIAL_ZOOM;
    state = applyZoomAction(state, { type: "zoom-out" }, fitted, frame);
    expect(state).toEqual(INITIAL_ZOOM);
    for (let i = 0; i < 30; i++) state = applyZoomAction(state, { type: "zoom-in" }, fitted, frame);
    expect(state.scale).toBe(MAX_SCALE);
  });

  it("réinitialiser revient à 100 %, centré", () => {
    const zoomed = zoomAt(INITIAL_ZOOM, 3, fitted, frame, { x: 200, y: 100 });
    expect(applyZoomAction(zoomed, { type: "reset" }, fitted, frame)).toEqual(INITIAL_ZOOM);
  });

  it("zoomer autour d'un point garde ce point immobile à l'écran", () => {
    const focal = { x: 150, y: -80 };
    const before = INITIAL_ZOOM;
    const after = zoomAt(before, 2, fitted, frame, focal);
    // Point de l'image sous le curseur avant : p = (f − o) / s.
    const p = { x: (focal.x - before.offset.x) / before.scale, y: (focal.y - before.offset.y) / before.scale };
    expect(p.x * after.scale + after.offset.x).toBeCloseTo(focal.x);
    expect(p.y * after.scale + after.offset.y).toBeCloseTo(focal.y);
  });
});

describe("déplacement", () => {
  it("impossible à 100 % : l'image tient déjà dans le cadre", () => {
    expect(panBy(INITIAL_ZOOM, { x: 300, y: 300 }, fitted, frame)).toEqual(INITIAL_ZOOM);
  });

  it("possible une fois agrandie, mais l'image ne quitte jamais le cadre", () => {
    const zoomed = { scale: 2, offset: { x: 0, y: 0 } };
    const moved = panBy(zoomed, { x: 10_000, y: -10_000 }, fitted, frame);
    // Bornes : (taille ajustée × échelle − cadre) / 2.
    expect(moved.offset.x).toBeCloseTo((fitted.width * 2 - frame.width) / 2);
    expect(moved.offset.y).toBeCloseTo(-(fitted.height * 2 - frame.height) / 2);
  });

  it("pas de déplacement vertical tant que l'image agrandie tient en hauteur", () => {
    expect(clampOffset({ x: 0, y: 50 }, 1.05, fitted, frame).y).toBe(0);
  });
});

describe("clavier", () => {
  it.each([
    ["+", "zoom-in"],
    ["=", "zoom-in"],
    ["-", "zoom-out"],
    ["0", "reset"],
  ])("« %s » → %s", (key, type) => {
    expect(keyToAction(key)?.type).toBe(type);
  });

  it("les flèches déplacent la vue d'un pas", () => {
    expect(keyToAction("ArrowRight")).toEqual({ type: "pan", delta: { x: -PAN_STEP, y: 0 } });
    expect(keyToAction("ArrowDown")).toEqual({ type: "pan", delta: { x: 0, y: -PAN_STEP } });
  });

  it("les autres touches sont ignorées (Tab, Échap, lettres…)", () => {
    for (const key of ["Tab", "Escape", "a", "Enter", " "]) expect(keyToAction(key)).toBeNull();
  });
});
