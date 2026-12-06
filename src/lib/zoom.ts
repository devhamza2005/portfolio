/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  ZOOM ET DÉPLACEMENT D'UNE IMAGE — logique pure
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Utilisée par le visualiseur de certificats (`ImageZoom`). Aucune dépendance
 * au DOM : tout se teste avec Vitest.
 *
 * ── Modèle ────────────────────────────────────────────────────────────────
 *
 * L'image est d'abord AJUSTÉE au cadre (`object-contain` : proportions
 * conservées, aucun recadrage), ce qui donne sa taille « à 100 % ». Le zoom
 * applique ensuite `translate(offset) scale(scale)` autour du centre du cadre.
 *
 * Un point p (relatif au centre, en pixels de l'image ajustée) apparaît à
 * l'écran en `p × scale + offset`. Pour zoomer « autour » d'un point focal f
 * (curseur, milieu d'un pincement), on garde ce point immobile :
 *
 *     f = p·s1 + o1 = p·s2 + o2   ⇒   o2 = f − (f − o1)·s2/s1
 *
 * Le déplacement est borné : l'image agrandie ne peut jamais quitter le cadre.
 */

export const MIN_SCALE = 1;
export const MAX_SCALE = 5;
export const ZOOM_STEP = 1.25;
/** Déplacement au clavier, en pixels. */
export const PAN_STEP = 48;

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type ZoomState = { scale: number; offset: Point };

export const INITIAL_ZOOM: ZoomState = { scale: 1, offset: { x: 0, y: 0 } };

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_SCALE;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** Taille de l'image une fois ajustée au cadre (proportions conservées). */
export function fitSize(natural: Size | null, frame: Size): Size {
  if (!natural || natural.width <= 0 || natural.height <= 0) return frame;
  const ratio = Math.min(frame.width / natural.width, frame.height / natural.height);
  return { width: natural.width * ratio, height: natural.height * ratio };
}

/** Borne le décalage pour que l'image agrandie reste dans le cadre. */
export function clampOffset(offset: Point, scale: number, fitted: Size, frame: Size): Point {
  const maxX = Math.max(0, (fitted.width * scale - frame.width) / 2);
  const maxY = Math.max(0, (fitted.height * scale - frame.height) / 2);
  const clamp = (value: number, max: number) => (max === 0 ? 0 : Math.min(max, Math.max(-max, value)));
  return { x: clamp(offset.x, maxX), y: clamp(offset.y, maxY) };
}

/**
 * Zoome d'un facteur autour d'un point focal (relatif au centre du cadre).
 * Sans point focal : zoom centré.
 */
export function zoomAt(
  state: ZoomState,
  factor: number,
  fitted: Size,
  frame: Size,
  focal: Point = { x: 0, y: 0 },
): ZoomState {
  const scale = clampScale(state.scale * factor);
  if (scale === MIN_SCALE) return INITIAL_ZOOM;
  const ratio = scale / state.scale;
  const offset = {
    x: focal.x - (focal.x - state.offset.x) * ratio,
    y: focal.y - (focal.y - state.offset.y) * ratio,
  };
  return { scale, offset: clampOffset(offset, scale, fitted, frame) };
}

export function panBy(state: ZoomState, delta: Point, fitted: Size, frame: Size): ZoomState {
  if (state.scale <= MIN_SCALE) return INITIAL_ZOOM;
  const offset = { x: state.offset.x + delta.x, y: state.offset.y + delta.y };
  return { scale: state.scale, offset: clampOffset(offset, state.scale, fitted, frame) };
}

export type ZoomAction =
  | { type: "zoom-in" }
  | { type: "zoom-out" }
  | { type: "reset" }
  | { type: "pan"; delta: Point };

/**
 * Raccourcis clavier du visualiseur (quand il a le focus) :
 * `+` / `=` zoom avant, `-` zoom arrière, `0` réinitialiser, flèches pour se
 * déplacer dans l'image agrandie. Les flèches déplacent la VUE : « droite »
 * montre la partie droite du document, quelle que soit la langue (un
 * certificat se lit dans son propre sens, indépendamment de la page).
 */
export function keyToAction(key: string): ZoomAction | null {
  switch (key) {
    case "+":
    case "=":
    case "Add":
      return { type: "zoom-in" };
    case "-":
    case "_":
    case "Subtract":
      return { type: "zoom-out" };
    case "0":
      return { type: "reset" };
    case "ArrowLeft":
      return { type: "pan", delta: { x: PAN_STEP, y: 0 } };
    case "ArrowRight":
      return { type: "pan", delta: { x: -PAN_STEP, y: 0 } };
    case "ArrowUp":
      return { type: "pan", delta: { x: 0, y: PAN_STEP } };
    case "ArrowDown":
      return { type: "pan", delta: { x: 0, y: -PAN_STEP } };
    default:
      return null;
  }
}

/** Applique une action au state (point d'entrée unique, utilisé aussi par les boutons). */
export function applyZoomAction(state: ZoomState, action: ZoomAction, fitted: Size, frame: Size): ZoomState {
  switch (action.type) {
    case "zoom-in":
      return zoomAt(state, ZOOM_STEP, fitted, frame);
    case "zoom-out":
      return zoomAt(state, 1 / ZOOM_STEP, fitted, frame);
    case "reset":
      return INITIAL_ZOOM;
    case "pan":
      return panBy(state, action.delta, fitted, frame);
  }
}
