"use client";

import { memo, useEffect, useRef } from "react";
import { getPdfDoc } from "@/lib/pdf/docRegistry";
import { AnnotationLayer } from "./AnnotationLayer";
import { TextEditLayer } from "./TextEditLayer";
import type { EditorPage } from "@/lib/types";

const MAX_DPR = 2;

function PageViewImpl({
  page,
  zoom,
  pageNumber,
}: {
  page: EditorPage;
  zoom: number;
  pageNumber: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (page.docId === "blank") {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.floor(page.width * zoom * dpr);
      canvas.height = Math.floor(page.height * zoom * dpr);
      canvas.style.width = `${page.width * zoom}px`;
      canvas.style.height = `${page.height * zoom}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    let task: { promise: Promise<void>; cancel: () => void } | undefined;
    let cancelled = false;

    (async () => {
      const doc = getPdfDoc(page.docId);
      if (!doc) return;
      const p = await doc.getPage(page.pageIndex + 1);
      if (cancelled) return;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const rotation = (page.baseRotation + page.rotation) % 360;
      const vp = p.getViewport({ scale: zoom * dpr, rotation });
      const ctx = canvas.getContext("2d");
      if (!ctx || cancelled) return;
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.style.width = `${vp.width / dpr}px`;
      canvas.style.height = `${vp.height / dpr}px`;
      try {
        task = p.render({ canvas, canvasContext: ctx, viewport: vp }) as typeof task;
        await task!.promise;
      } catch (err) {
        if (!cancelled)
          console.error("[PageView] render failed on page", pageNumber, err);
      }
    })();

    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        /* noop */
      }
    };
  }, [
    page.docId,
    page.pageIndex,
    page.width,
    page.height,
    page.baseRotation,
    page.rotation,
    zoom,
    pageNumber,
  ]);

  const w = page.width * zoom;
  const h = page.height * zoom;

  return (
    <div
      data-page-id={page.id}
      data-page-number={pageNumber}
      className="page-shadow relative shrink-0 bg-white"
      style={{ width: w, height: h }}
    >
      <canvas ref={canvasRef} className="absolute left-0 top-0 block" />
      <AnnotationLayer page={page} zoom={zoom} />
      <TextEditLayer page={page} zoom={zoom} />
      <div className="pointer-events-none absolute -top-6 left-0 select-none text-xs font-medium text-zinc-400">
        Page {pageNumber}
      </div>
    </div>
  );
}

export const PageView = memo(
  PageViewImpl,
  (a, b) =>
    a.page.id === b.page.id &&
    a.page.width === b.page.width &&
    a.page.height === b.page.height &&
    a.page.baseRotation === b.page.baseRotation &&
    a.page.rotation === b.page.rotation &&
    a.zoom === b.zoom &&
    a.pageNumber === b.pageNumber,
);
