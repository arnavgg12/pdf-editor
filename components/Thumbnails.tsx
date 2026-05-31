"use client";

import { useEffect, useRef, type RefObject } from "react";
import { getPdfDoc } from "@/lib/pdf/docRegistry";
import { useEditor } from "@/lib/store";
import type { EditorPage } from "@/lib/types";

const THUMB_W = 132;

function Thumb({
  page,
  index,
  active,
  onSelect,
}: {
  page: EditorPage;
  index: number;
  active: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const scale = THUMB_W / page.width;
    if (page.docId === "blank") {
      canvas.width = THUMB_W;
      canvas.height = Math.round(page.height * scale);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }
    let cancelled = false;
    let task: { promise: Promise<void>; cancel: () => void } | undefined;
    (async () => {
      const doc = getPdfDoc(page.docId);
      if (!doc) return;
      const p = await doc.getPage(page.pageIndex + 1);
      if (cancelled) return;
      const rotation = (page.baseRotation + page.rotation) % 360;
      const vp = p.getViewport({ scale, rotation });
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      task = p.render({ canvas, canvasContext: ctx, viewport: vp }) as typeof task;
      try {
        await task!.promise;
      } catch {
        /* cancelled */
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
  }, [page.docId, page.pageIndex, page.rotation, page.baseRotation, page.width, page.height]);

  return (
    <button
      onClick={onSelect}
      className="group flex w-full flex-col items-center gap-1.5 outline-none"
    >
      <span
        className={`relative block overflow-hidden rounded-md border bg-white transition ${
          active
            ? "border-indigo-500 ring-2 ring-indigo-500/30"
            : "border-zinc-200 group-hover:border-zinc-300"
        }`}
      >
        <canvas ref={ref} className="block" />
      </span>
      <span
        className={`text-[11px] font-medium ${active ? "text-indigo-600" : "text-zinc-400"}`}
      >
        {index + 1}
      </span>
    </button>
  );
}

export function Thumbnails({
  scrollRef,
}: {
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const pages = useEditor((s) => s.pages);
  const currentPageId = useEditor((s) => s.currentPageId);
  const setCurrentPage = useEditor((s) => s.setCurrentPage);

  const select = (page: EditorPage) => {
    setCurrentPage(page.id);
    const container = scrollRef.current;
    const target = container?.querySelector<HTMLElement>(
      `[data-page-id="${page.id}"]`,
    );
    if (container && target) {
      container.scrollTo({
        top: target.offsetTop - 28,
        behavior: "smooth",
      });
    }
  };

  return (
    <aside className="hidden w-[180px] shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 md:flex">
      <div className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
        Pages · {pages.length}
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-6">
        {pages.map((page, i) => (
          <Thumb
            key={page.id}
            page={page}
            index={i}
            active={page.id === currentPageId}
            onSelect={() => select(page)}
          />
        ))}
      </div>
    </aside>
  );
}
