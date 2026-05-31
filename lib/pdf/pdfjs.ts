// Lazy, client-only loader for pdf.js. We dynamic-import so the library never
// runs during server rendering, and we point it at the worker copied into
// /public (version-matched to the installed pdfjs-dist).

type PdfjsModule = typeof import("pdfjs-dist");

let cached: PdfjsModule | null = null;
let loading: Promise<PdfjsModule> | null = null;

/**
 * pdf.js schedules its canvas-render continuations with requestAnimationFrame,
 * and rAF callbacks are suspended while a tab is hidden/backgrounded — which
 * freezes rendering mid-page. Route rAF through setTimeout while the document is
 * hidden so pages still finish rendering in background tabs. No-op when visible,
 * so foreground rendering keeps native rAF performance.
 */
function installRafFallback() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { __rafFallback?: boolean };
  if (w.__rafFallback) return;
  w.__rafFallback = true;
  const nativeRAF = window.requestAnimationFrame.bind(window);
  const nativeCAF = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb: FrameRequestCallback): number =>
    document.visibilityState === "hidden"
      ? (window.setTimeout(
          () => cb(performance.now()),
          16,
        ) as unknown as number)
      : nativeRAF(cb);
  window.cancelAnimationFrame = (id: number) => {
    clearTimeout(id);
    nativeCAF(id);
  };
}

export async function getPdfjs(): Promise<PdfjsModule> {
  if (cached) return cached;
  if (!loading) {
    loading = import("pdfjs-dist").then((mod) => {
      installRafFallback();
      mod.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      cached = mod;
      if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
        (window as unknown as { __pdfjs?: unknown }).__pdfjs = mod;
      }
      return mod;
    });
  }
  return loading;
}

export type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
