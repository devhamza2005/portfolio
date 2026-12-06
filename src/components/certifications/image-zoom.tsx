"use client";

import { ImageOff, Loader2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  applyZoomAction,
  INITIAL_ZOOM,
  keyToAction,
  MAX_SCALE,
  MIN_SCALE,
  zoomAt,
  panBy,
  fitSize,
  type Point,
  type Size,
  type ZoomAction,
  type ZoomState,
} from "@/lib/zoom";

export type ImageZoomLabels = {
  zoomIn: string;
  zoomOut: string;
  resetZoom: string;
  zoomLevel: string;
  viewerHint: string;
  imageError: string;
};

/**
 * Visualiseur d'image avec zoom et déplacement — sans dépendance.
 *
 *  • Proportions conservées, aucun recadrage : l'image est ajustée au cadre
 *    (`object-contain`), puis agrandie par une transformation CSS.
 *  • Image ORIGINALE (`unoptimized`) : le navigateur rééchantillonne depuis
 *    le fichier source, le texte d'un certificat reste net en zoom.
 *  • Chargement différé : ce composant n'est monté qu'à l'ouverture de la
 *    modale (Radix démonte le contenu fermé) ; rien n'est téléchargé avant.
 *  • Commandes : boutons (+, −, réinitialiser), molette, glisser, pincement
 *    à deux doigts, double-clic, et clavier (+, −, 0, flèches) quand le cadre
 *    a le focus. La logique vit dans `src/lib/zoom.ts`, testée seule.
 *  • `prefers-reduced-motion` : la règle globale du site ramène la transition
 *    à une durée nulle ; aucune animation propre n'est ajoutée ici.
 */
export function ImageZoom({
  src,
  alt,
  locale,
  labels,
}: {
  src: string;
  alt: string;
  locale: string;
  labels: ImageZoomLabels;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [zoom, setZoom] = useState<ZoomState>(INITIAL_ZOOM);
  const [natural, setNatural] = useState<Size | null>(null);
  const [frame, setFrame] = useState<Size>({ width: 0, height: 0 });
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [dragging, setDragging] = useState(false);

  // Pointeurs actifs : un seul → déplacement ; deux → pincement.
  const pointers = useRef(new Map<number, Point>());
  const pinchDistance = useRef<number | null>(null);

  const fitted = fitSize(natural, frame);
  const zoomed = zoom.scale > MIN_SCALE;

  // Dimensions du cadre, suivies au redimensionnement (rotation d'écran…).
  useLayoutEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const measure = () => setFrame({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const apply = useCallback(
    (action: ZoomAction) => setZoom((current) => applyZoomAction(current, action, fitted, frame)),
    [fitted, frame],
  );

  /** Coordonnées d'un événement, relatives au centre du cadre. */
  const toFocal = (clientX: number, clientY: number): Point => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 };
  };

  // Molette : écouteur non passif, pour empêcher le défilement de la modale.
  useEffect(() => {
    const element = frameRef.current;
    if (!element || status !== "ready") return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
      const rect = element.getBoundingClientRect();
      const focal = { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
      setZoom((current) => zoomAt(current, factor, fitted, frame, focal));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [fitted, frame, status]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (status !== "ready") return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      pinchDistance.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
    if (pointers.current.size === 1 && zoomed) setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, current);

    if (pointers.current.size === 2 && pinchDistance.current) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const factor = distance / pinchDistance.current;
      pinchDistance.current = distance;
      const focal = toFocal((a.x + b.x) / 2, (a.y + b.y) / 2);
      setZoom((state) => zoomAt(state, factor, fitted, frame, focal));
      return;
    }
    if (pointers.current.size === 1 && zoomed) {
      const delta = { x: current.x - previous.x, y: current.y - previous.y };
      setZoom((state) => panBy(state, delta, fitted, frame));
    }
  };

  const onPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinchDistance.current = null;
    if (pointers.current.size === 0) setDragging(false);
  };

  const onDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (status !== "ready") return;
    const focal = toFocal(event.clientX, event.clientY);
    setZoom((state) => (state.scale > MIN_SCALE ? INITIAL_ZOOM : zoomAt(state, 2.5, fitted, frame, focal)));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (status !== "ready") return;
    const action = keyToAction(event.key);
    if (!action) return;
    event.preventDefault();
    apply(action);
  };

  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(zoom.scale);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div
        ref={frameRef}
        role="group"
        tabIndex={status === "ready" ? 0 : -1}
        aria-label={alt}
        aria-describedby={hintId}
        data-testid="zoom-frame"
        data-scale={zoom.scale}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        dir="ltr"
        className={cn(
          "bg-elevated border-border relative min-h-0 flex-1 overflow-hidden rounded-[var(--radius-md)] border",
          "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
          // Non agrandie : le défilement vertical de la modale reste possible au doigt.
          zoomed ? "touch-none" : "touch-pan-y",
          zoomed ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in",
        )}
      >
        <div
          data-testid="zoom-layer"
          className={cn("absolute inset-0", !dragging && "transition-transform duration-200 ease-out")}
          style={{
            transform: `translate3d(${zoom.offset.x}px, ${zoom.offset.y}px, 0) scale(${zoom.scale})`,
            transformOrigin: "center center",
          }}
        >
          {status !== "error" ? (
            <Image
              src={src}
              alt={alt}
              fill
              unoptimized
              sizes="100vw"
              draggable={false}
              className="object-contain select-none"
              onLoad={(event) => {
                const image = event.currentTarget;
                setNatural({ width: image.naturalWidth, height: image.naturalHeight });
                setStatus("ready");
              }}
              onError={() => setStatus("error")}
            />
          ) : null}
        </div>

        {status === "loading" ? (
          <div className="text-subtle absolute inset-0 grid place-items-center" aria-hidden>
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : null}
        {status === "error" ? (
          <div className="text-subtle absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm">
            <ImageOff className="size-6" aria-hidden />
            {labels.imageError}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={hintId} className="text-subtle min-w-0 flex-1 text-xs">
          {labels.viewerHint}
        </p>
        <div className="flex items-center gap-1" dir="ltr">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => apply({ type: "zoom-out" })}
            disabled={status !== "ready" || zoom.scale <= MIN_SCALE}
            aria-label={labels.zoomOut}
            title={labels.zoomOut}
          >
            <ZoomOut />
          </Button>
          <output
            className="text-muted w-14 text-center font-mono text-xs tabular-nums"
            aria-live="polite"
            aria-label={labels.zoomLevel}
            data-testid="zoom-level"
          >
            {percent}
          </output>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => apply({ type: "zoom-in" })}
            disabled={status !== "ready" || zoom.scale >= MAX_SCALE}
            aria-label={labels.zoomIn}
            title={labels.zoomIn}
          >
            <ZoomIn />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => apply({ type: "reset" })}
            disabled={status !== "ready" || !zoomed}
            aria-label={labels.resetZoom}
            title={labels.resetZoom}
          >
            <RotateCcw />
          </Button>
        </div>
      </div>
    </div>
  );
}
