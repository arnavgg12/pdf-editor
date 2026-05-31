"use client";

import { create } from "zustand";
import type { Tool, LoadedDoc, EditorPage } from "./types";
import { clamp } from "./util";

type Snapshot = EditorPage[];

const cloneSnapshot = (pages: EditorPage[]): Snapshot =>
  pages.map((p) => ({ ...p, fabricJSON: p.fabricJSON ?? null }));

interface EditorState {
  docs: Record<string, LoadedDoc>;
  pages: EditorPage[];
  fileName: string;

  zoom: number;
  tool: Tool;
  currentPageId: string | null;

  // tool style state
  color: string;
  strokeWidth: number;
  fontSize: number;
  fontFamily: string;
  highlightColor: string;

  isExporting: boolean;

  // history
  restoreNonce: number; // bumped when pages are restored out-of-band (undo/redo/page-ops)
  history: Snapshot[];
  redoStack: Snapshot[];
  lastCommitted: Snapshot;

  setTool: (t: Tool) => void;
  setZoom: (z: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setColor: (c: string) => void;
  setStrokeWidth: (n: number) => void;
  setFontSize: (n: number) => void;
  setFontFamily: (f: string) => void;
  setHighlightColor: (c: string) => void;
  setCurrentPage: (id: string) => void;

  setDocument: (doc: LoadedDoc, pages: EditorPage[], fileName: string) => void;
  addDoc: (doc: LoadedDoc) => void;
  updatePageJSON: (pageId: string, json: unknown) => void;
  /** Replace the whole page list (page ops). Commits to history by default. */
  setPages: (pages: EditorPage[], commit?: boolean) => void;
  rotatePage: (pageId: string, delta: number) => void;
  deletePage: (pageId: string) => void;
  movePage: (pageId: string, dir: -1 | 1) => void;
  insertBlankAfter: (pageId: string) => void;
  /** Record a history checkpoint after a settled edit. */
  commit: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setExporting: (v: boolean) => void;
  reset: () => void;
}

const MAX_HISTORY = 60;

export const useEditor = create<EditorState>((set, get) => ({
  docs: {},
  pages: [],
  fileName: "document.pdf",

  zoom: 1,
  tool: "select",
  currentPageId: null,

  color: "#1f2937",
  strokeWidth: 3,
  fontSize: 16,
  fontFamily: "Helvetica",
  highlightColor: "#fde047",

  isExporting: false,

  restoreNonce: 0,
  history: [],
  redoStack: [],
  lastCommitted: [],

  setTool: (t) => set({ tool: t }),
  setZoom: (z) => set({ zoom: clamp(z, 0.25, 5) }),
  zoomIn: () => set({ zoom: clamp(get().zoom + 0.15, 0.25, 5) }),
  zoomOut: () => set({ zoom: clamp(get().zoom - 0.15, 0.25, 5) }),
  setColor: (c) => set({ color: c }),
  setStrokeWidth: (n) => set({ strokeWidth: n }),
  setFontSize: (n) => set({ fontSize: n }),
  setFontFamily: (f) => set({ fontFamily: f }),
  setHighlightColor: (c) => set({ highlightColor: c }),
  setCurrentPage: (id) => set({ currentPageId: id }),

  setDocument: (doc, pages, fileName) =>
    set({
      docs: { [doc.id]: doc },
      pages,
      fileName,
      currentPageId: pages[0]?.id ?? null,
      zoom: 1,
      history: [],
      redoStack: [],
      lastCommitted: cloneSnapshot(pages),
      restoreNonce: 0,
    }),

  addDoc: (doc) => set((s) => ({ docs: { ...s.docs, [doc.id]: doc } })),

  updatePageJSON: (pageId, json) =>
    set((s) => ({
      pages: s.pages.map((p) =>
        p.id === pageId ? { ...p, fabricJSON: json } : p,
      ),
    })),

  setPages: (pages, commit = true) => {
    if (commit) {
      const { lastCommitted, history } = get();
      set({
        pages,
        history: [...history, lastCommitted].slice(-MAX_HISTORY),
        redoStack: [],
        lastCommitted: cloneSnapshot(pages),
        restoreNonce: get().restoreNonce + 1,
      });
    } else {
      set({ pages });
    }
  },

  rotatePage: (pageId, delta) => {
    const swap = Math.abs(delta) % 180 !== 0;
    const pages = get().pages.map((p) =>
      p.id === pageId
        ? {
            ...p,
            rotation: ((p.rotation + delta) % 360 + 360) % 360,
            width: swap ? p.height : p.width,
            height: swap ? p.width : p.height,
          }
        : p,
    );
    get().setPages(pages, true);
  },

  deletePage: (pageId) => {
    const { pages } = get();
    if (pages.length <= 1) return;
    const next = pages.filter((p) => p.id !== pageId);
    const cur = get().currentPageId;
    get().setPages(next, true);
    if (cur === pageId) set({ currentPageId: next[0]?.id ?? null });
  },

  movePage: (pageId, dir) => {
    const pages = [...get().pages];
    const i = pages.findIndex((p) => p.id === pageId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= pages.length) return;
    [pages[i], pages[j]] = [pages[j], pages[i]];
    get().setPages(pages, true);
  },

  insertBlankAfter: (pageId) => {
    const pages = [...get().pages];
    const i = pages.findIndex((p) => p.id === pageId);
    const ref = pages[i] ?? pages[0];
    const blank: EditorPage = {
      id: Math.random().toString(36).slice(2, 12),
      docId: "blank",
      pageIndex: 0,
      width: ref ? ref.width : 612,
      height: ref ? ref.height : 792,
      baseRotation: 0,
      rotation: 0,
      fabricJSON: null,
    };
    pages.splice(i + 1, 0, blank);
    get().setPages(pages, true);
  },

  commit: () => {
    const { pages, lastCommitted, history } = get();
    set({
      history: [...history, lastCommitted].slice(-MAX_HISTORY),
      redoStack: [],
      lastCommitted: cloneSnapshot(pages),
    });
  },

  undo: () => {
    const { history, redoStack, pages } = get();
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    set({
      pages: cloneSnapshot(prev),
      history: history.slice(0, -1),
      redoStack: [...redoStack, cloneSnapshot(pages)].slice(-MAX_HISTORY),
      lastCommitted: cloneSnapshot(prev),
      restoreNonce: get().restoreNonce + 1,
    });
  },

  redo: () => {
    const { history, redoStack, pages } = get();
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    set({
      pages: cloneSnapshot(next),
      redoStack: redoStack.slice(0, -1),
      history: [...history, cloneSnapshot(pages)].slice(-MAX_HISTORY),
      lastCommitted: cloneSnapshot(next),
      restoreNonce: get().restoreNonce + 1,
    });
  },

  canUndo: () => get().history.length > 0,
  canRedo: () => get().redoStack.length > 0,

  setExporting: (v) => set({ isExporting: v }),

  reset: () =>
    set({
      docs: {},
      pages: [],
      currentPageId: null,
      fileName: "document.pdf",
      history: [],
      redoStack: [],
      lastCommitted: [],
      zoom: 1,
      tool: "select",
    }),
}));

if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  (window as unknown as { __editor?: unknown }).__editor = useEditor;
}
