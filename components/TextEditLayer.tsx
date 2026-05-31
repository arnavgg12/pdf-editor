"use client";

import { useEffect, useRef, useState } from "react";
import { extractPageText, type TextItem } from "@/lib/pdf/extractText";
import { getCanvasApi } from "@/lib/fabric/registry";
import { sampleColors } from "@/lib/pdf/sampleColor";
import { useEditor } from "@/lib/store";
import type { EditorPage } from "@/lib/types";

/** Overlays the page's existing text with transparent click targets. In
 *  "edit-text" mode, clicking a run hands it to the fabric layer as an editable
 *  text box (with a colour-matched cover over the original). */
export function TextEditLayer({
  page,
  zoom,
}: {
  page: EditorPage;
  zoom: number;
}) {
  const tool = useEditor((s) => s.tool);
  const [items, setItems] = useState<TextItem[]>([]);
  const [converted, setConverted] = useState<Set<number>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (page.docId === "blank") {
      setItems([]);
      return;
    }
    (async () => {
      const its = await extractPageText(
        page.docId,
        page.pageIndex,
        (page.baseRotation + page.rotation) % 360,
      );
      if (!cancelled) setItems(its);
    })();
    return () => {
      cancelled = true;
    };
  }, [page.docId, page.pageIndex, page.baseRotation, page.rotation]);

  const active = tool === "edit-text";

  const handleClick = (item: TextItem, idx: number) => {
    const api = getCanvasApi(page.id);
    if (!api) return;
    const wrapper = containerRef.current?.closest("[data-page-id]");
    const bitmap = wrapper?.querySelector<HTMLCanvasElement>(":scope > canvas");
    let coverColor = "#ffffff";
    let textColor = "#111111";
    if (bitmap) {
      const c = sampleColors(bitmap, item, page.width, zoom);
      coverColor = c.bg;
      textColor = c.text;
    }
    api.addTextEdit({
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
      fontSize: item.fontSize,
      displayFamily: item.displayFamily,
      exportKey: item.exportKey,
      text: item.str,
      coverColor,
      textColor,
      bold: item.bold,
      italic: item.italic,
      align: item.align,
      fontRef: item.fontFamily,
    });
    setConverted((prev) => new Set(prev).add(idx));
    useEditor.getState().setTool("select");
  };

  return (
    <div
      ref={containerRef}
      className="absolute left-0 top-0 origin-top-left"
      style={{
        width: page.width,
        height: page.height,
        transform: `scale(${zoom})`,
        pointerEvents: "none",
      }}
    >
      {active &&
        items.map((it, idx) =>
          converted.has(idx) ? null : (
            <div
              key={idx}
              onClick={() => handleClick(it, idx)}
              title="Click to edit this text"
              className="absolute cursor-text rounded-[2px] transition-colors hover:bg-indigo-400/25 hover:shadow-[0_0_0_1px_rgba(79,70,229,0.6)]"
              style={{
                left: it.x,
                top: it.y,
                width: Math.max(it.w, 6),
                height: it.h,
                pointerEvents: "auto",
              }}
            />
          ),
        )}
    </div>
  );
}
