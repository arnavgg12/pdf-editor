"use client";

import { useRef } from "react";
import {
  MousePointer2,
  Type,
  TextCursorInput,
  Pen,
  Highlighter,
  Square,
  Circle,
  Minus,
  MoveUpRight,
  ImageIcon,
  Signature,
  Eraser,
  Trash2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Download,
  FolderOpen,
  Loader2,
} from "lucide-react";
import { useEditor } from "@/lib/store";
import type { Tool } from "@/lib/types";

const TOOL_GROUPS: { id: Tool; label: string; icon: typeof Type }[][] = [
  [{ id: "select", label: "Select / move (V)", icon: MousePointer2 }],
  [
    { id: "edit-text", label: "Edit existing text (E)", icon: TextCursorInput },
    { id: "add-text", label: "Add text box (T)", icon: Type },
  ],
  [
    { id: "draw", label: "Freehand draw (D)", icon: Pen },
    { id: "highlight", label: "Highlighter (H)", icon: Highlighter },
  ],
  [
    { id: "rect", label: "Rectangle (R)", icon: Square },
    { id: "ellipse", label: "Ellipse (O)", icon: Circle },
    { id: "line", label: "Line (L)", icon: Minus },
    { id: "arrow", label: "Arrow (A)", icon: MoveUpRight },
  ],
  [
    { id: "whiteout", label: "Whiteout / cover (W)", icon: Eraser },
    { id: "erase", label: "Erase: click to delete (Del)", icon: Trash2 },
  ],
];

function ToolButton({
  id,
  label,
  icon: Icon,
}: {
  id: Tool;
  label: string;
  icon: typeof Type;
}) {
  const tool = useEditor((s) => s.tool);
  const setTool = useEditor((s) => s.setTool);
  const active = tool === id;
  return (
    <button
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={() => setTool(id)}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
        active
          ? "bg-indigo-600 text-white shadow-sm"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      }`}
    >
      <Icon size={18} strokeWidth={2} />
    </button>
  );
}

export function Toolbar({
  onOpenFile,
  onExport,
  onInsertImage,
  onAddSignature,
}: {
  onOpenFile: (file: File) => void;
  onExport: () => void;
  onInsertImage: () => void;
  onAddSignature: () => void;
}) {
  const zoom = useEditor((s) => s.zoom);
  const zoomIn = useEditor((s) => s.zoomIn);
  const zoomOut = useEditor((s) => s.zoomOut);
  const setZoom = useEditor((s) => s.setZoom);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const history = useEditor((s) => s.history);
  const redoStack = useEditor((s) => s.redoStack);
  const isExporting = useEditor((s) => s.isExporting);
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <header className="z-20 flex items-center gap-2 border-b border-zinc-200 bg-white/90 px-3 py-2 backdrop-blur">
      <div className="flex items-center gap-2 pr-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
          V
        </div>
        <span className="hidden text-sm font-semibold tracking-tight text-zinc-800 lg:inline">
          Vellum
        </span>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onOpenFile(f);
          e.target.value = "";
        }}
      />
      <button
        title="Open a PDF"
        onClick={() => fileInput.current?.click()}
        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      >
        <FolderOpen size={17} />
        <span className="hidden sm:inline">Open</span>
      </button>

      <div className="mx-1 h-6 w-px bg-zinc-200" />

      <div className="flex items-center gap-1 overflow-x-auto">
        {TOOL_GROUPS.map((group, gi) => (
          <div key={gi} className="flex items-center gap-0.5">
            {gi > 0 && <div className="mx-1 h-6 w-px bg-zinc-200" />}
            {group.map((t) => (
              <ToolButton key={t.id} id={t.id} label={t.label} icon={t.icon} />
            ))}
          </div>
        ))}
        <div className="mx-1 h-6 w-px bg-zinc-200" />
        <button
          title="Insert image"
          aria-label="Insert image"
          onClick={onInsertImage}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
        >
          <ImageIcon size={18} />
        </button>
        <button
          title="Add signature"
          aria-label="Add signature"
          onClick={onAddSignature}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
        >
          <Signature size={18} />
        </button>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button
          title="Undo (Ctrl+Z)"
          disabled={history.length === 0}
          onClick={undo}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition enabled:hover:bg-zinc-100 enabled:hover:text-zinc-900 disabled:opacity-30"
        >
          <Undo2 size={18} />
        </button>
        <button
          title="Redo (Ctrl+Shift+Z)"
          disabled={redoStack.length === 0}
          onClick={redo}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition enabled:hover:bg-zinc-100 enabled:hover:text-zinc-900 disabled:opacity-30"
        >
          <Redo2 size={18} />
        </button>

        <div className="mx-1 h-6 w-px bg-zinc-200" />

        <div className="flex items-center rounded-lg border border-zinc-200">
          <button
            title="Zoom out"
            onClick={zoomOut}
            className="flex h-8 w-8 items-center justify-center rounded-l-lg text-zinc-600 hover:bg-zinc-100"
          >
            <ZoomOut size={16} />
          </button>
          <button
            onClick={() => setZoom(1)}
            title="Reset zoom"
            className="w-12 text-center text-xs font-medium tabular-nums text-zinc-600 hover:text-zinc-900"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            title="Zoom in"
            onClick={zoomIn}
            className="flex h-8 w-8 items-center justify-center rounded-r-lg text-zinc-600 hover:bg-zinc-100"
          >
            <ZoomIn size={16} />
          </button>
        </div>

        <div className="mx-1 h-6 w-px bg-zinc-200" />

        <button
          onClick={onExport}
          disabled={isExporting}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {isExporting ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Download size={16} />
          )}
          <span className="hidden sm:inline">{isExporting ? "Saving…" : "Download"}</span>
        </button>
      </div>
    </header>
  );
}
