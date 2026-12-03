"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/** Output size of a profile picture (square). */
export const AVATAR_SIZE = 512;
const VIEW = 280; // on-screen crop square, px

/**
 * Crop + resize a profile picture in the browser before it is uploaded: drag to move, slider or buttons to zoom,
 * arrow keys to nudge. Produces a 512 x 512 WebP (JPEG where the browser cannot write WebP, e.g. older iPhones).
 * No library; the original photo never leaves the device, only the cropped result is uploaded.
 */
export function AvatarCropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (cropped: File) => Promise<void> }) {
  const { t, tx } = useLanguage();
  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      const s = baseScale(el);
      setPos({ x: (VIEW - el.naturalWidth * s) / 2, y: (VIEW - el.naturalHeight * s) / 2 });
    };
    el.onerror = () => setError("This image could not be opened. Try another one.");
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const baseScale = (el: HTMLImageElement) => Math.max(VIEW / el.naturalWidth, VIEW / el.naturalHeight);
  const scale = img ? baseScale(img) * zoom : 1;
  const clamp = (p: { x: number; y: number }, s = scale) => {
    if (!img) return p;
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    return { x: Math.min(0, Math.max(VIEW - w, p.x)), y: Math.min(0, Math.max(VIEW - h, p.y)) };
  };

  const setZoomKeepCenter = (z: number) => {
    if (!img) return;
    const nz = Math.min(4, Math.max(1, z));
    const old = baseScale(img) * zoom;
    const next = baseScale(img) * nz;
    const c = VIEW / 2;
    setPos(clamp({ x: c - (c - pos.x) * (next / old), y: c - (c - pos.y) * (next / old) }, next));
    setZoom(nz);
  };

  const save = async () => {
    if (!img) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser cannot crop images.");
      ctx.imageSmoothingQuality = "high";
      const side = VIEW / scale;
      ctx.drawImage(img, -pos.x / scale, -pos.y / scale, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.88));
      let blob = await toBlob("image/webp");
      if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
      if (!blob) throw new Error("The picture could not be prepared. Try another one.");
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      await onDone(new File([blob], `avatar.${ext}`, { type: blob.type }));
    } catch (e: any) {
      setError(e?.message || "The picture could not be saved.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="crop-title" className="w-full max-w-sm rounded-t-2xl border-2 border-ink bg-white p-5 sm:rounded-2xl">
        <h2 id="crop-title" className="text-lg font-extrabold text-ink">
          {t("Position your photo")}
        </h2>
        <p className="mt-1 text-sm text-pencil">{t("Drag to move. Zoom to fit your face in the circle.")}</p>

        <div
          className="relative mx-auto mt-4 touch-none select-none overflow-hidden rounded-xl border-2 border-ink bg-paper-deep outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          style={{ width: VIEW, height: VIEW }}
          tabIndex={0}
          aria-label={t("Photo crop area. Use the arrow keys to move the photo.")}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setPos(clamp({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = 10;
            const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
            const m = moves[e.key];
            if (m) {
              e.preventDefault();
              setPos(clamp({ x: pos.x + m[0], y: pos.y + m[1] }));
            }
          }}
        >
          {src && img ? (
             
            <img
              src={src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute left-0 top-0 max-w-none"
              style={{ width: img.naturalWidth * scale, height: img.naturalHeight * scale, transform: `translate(${pos.x}px, ${pos.y}px)` }}
            />
          ) : (
            !error && <Loader2 className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-spin text-pencil" />
          )}
          {/* Circle guide: what shows next to your messages and in the menu */}
          <div className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: "0 0 0 999px rgb(255 255 255 / 0.55)" }} aria-hidden="true" />
          <div className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-ink" aria-hidden="true" />
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={() => setZoomKeepCenter(zoom - 0.25)} className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-ink" aria-label={t("Zoom out")}>
            <ZoomOut className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoomKeepCenter(Number(e.target.value))}
            className="h-11 flex-1 accent-ink"
            aria-label={t("Zoom")}
          />
          <button type="button" onClick={() => setZoomKeepCenter(zoom + 0.25)} className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-ink" aria-label={t("Zoom in")}>
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>

        {error && <p className="mt-3 rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-700">{tx(error)}</p>}

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="sk-btn min-h-[48px] flex-1">
            {t("Cancel")}
          </button>
          <button type="button" onClick={save} disabled={busy || !img} className="sk-btn-ink min-h-[48px] flex-1 disabled:opacity-50">
            {busy ? t("Saving…") : t("Save photo")}
          </button>
        </div>
      </div>
    </div>
  );
}
