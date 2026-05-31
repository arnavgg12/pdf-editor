"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor } from "@/lib/store";
import { loadPdfFile } from "@/lib/pdf/loadFile";
import { buildPdf } from "@/lib/pdf/exportPdf";
import { downloadBytes, suffixFilename } from "@/lib/util";
import { getCanvasApi } from "@/lib/fabric/registry";
import { Toolbar } from "./Toolbar";
import { Thumbnails } from "./Thumbnails";
import { PageView } from "./PageView";
import { Dropzone } from "./Dropzone";
import { PropertiesPanel } from "./PropertiesPanel";
import { SignatureModal } from "./SignatureModal";
import type { Tool } from "@/lib/types";

const TOOL_KEYS: Record<string, Tool> = {
  v: "select",
  e: "edit-text",
  t: "add-text",
  d: "draw",
  h: "highlight",
  r: "rect",
  o: "ellipse",
  l: "line",
  a: "arrow",
  w: "whiteout",
};

export function EditorShell() {
  const pages = useEditor((s) => s.pages);
  const zoom = useEditor((s) => s.zoom);
  const setDocument = useEditor((s) => s.setDocument);
  const setCurrentPage = useEditor((s) => s.setCurrentPage);

  const scrollRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sigOpen, setSigOpen] = useState(false);

  const openFile = useCallback(
    async (file: File) => {
      setError(null);
      setLoading(true);
      try {
        const { doc, pages } = await loadPdfFile(file);
        setDocument(doc, pages, file.name);
      } catch (err) {
        console.error(err);
        setError("Couldn't open that PDF. It may be encrypted or corrupted.");
      } finally {
        setLoading(false);
      }
    },
    [setDocument],
  );

  const handleExport = useCallback(async () => {
    const { setExporting, fileName } = useEditor.getState();
    setExporting(true);
    setError(null);
    try {
      const bytes = await buildPdf();
      downloadBytes(bytes, suffixFilename(fileName, "(edited)"));
    } catch (err) {
      console.error(err);
      setError("Export failed — see the console for details.");
    } finally {
      useEditor.getState().setExporting(false);
    }
  }, []);

  const targetPageId = () => {
    const s = useEditor.getState();
    return s.currentPageId || s.pages[0]?.id || null;
  };

  const addImageToCurrent = (dataUrl: string) => {
    const id = targetPageId();
    if (id) getCanvasApi(id)?.addImage(dataUrl);
  };

  const onImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") addImageToCurrent(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Sync active page with scroll position.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || pages.length === 0) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mid = container.scrollTop + container.clientHeight * 0.35;
        const nodes = container.querySelectorAll<HTMLElement>("[data-page-id]");
        let best: string | null = null;
        for (const node of nodes) {
          if (node.offsetTop <= mid) best = node.dataset.pageId ?? best;
          else break;
        }
        if (best) setCurrentPage(best);
      });
    };
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [pages.length, setCurrentPage]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) useEditor.getState().redo();
        else useEditor.getState().undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        useEditor.getState().redo();
        return;
      }
      if (mod) return;
      if (editing) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        const id = targetPageId();
        if (id) getCanvasApi(id)?.deleteActive();
        e.preventDefault();
        return;
      }
      if (e.key === "Escape") {
        useEditor.getState().setTool("select");
        return;
      }
      const t = TOOL_KEYS[e.key.toLowerCase()];
      if (t) {
        useEditor.getState().setTool(t);
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (pages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {error && (
          <div className="bg-red-50 px-4 py-2 text-center text-sm text-red-600">
            {error}
          </div>
        )}
        <div className="min-h-0 flex-1">
          <Dropzone onFile={openFile} loading={loading} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar
        onOpenFile={openFile}
        onExport={handleExport}
        onInsertImage={() => imageInput.current?.click()}
        onAddSignature={() => setSigOpen(true)}
      />
      {error && (
        <div className="bg-red-50 px-4 py-1.5 text-center text-sm text-red-600">
          {error}
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <Thumbnails scrollRef={scrollRef} />
        <main
          ref={scrollRef}
          className="canvas-scroll flex min-h-0 flex-1 flex-col items-center gap-7 overflow-auto px-6 py-10"
        >
          {pages.map((page, i) => (
            <PageView key={page.id} page={page} zoom={zoom} pageNumber={i + 1} />
          ))}
        </main>
        <PropertiesPanel />
      </div>

      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImageFile(f);
          e.target.value = "";
        }}
      />
      <SignatureModal
        open={sigOpen}
        onClose={() => setSigOpen(false)}
        onInsert={addImageToCurrent}
      />
    </div>
  );
}
