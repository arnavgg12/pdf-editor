"use client";

import { useEditor } from "@/lib/store";
import { getCanvasApi } from "@/lib/fabric/registry";
import { Minus, Plus } from "lucide-react";

const SWATCHES = [
  "#1f2937",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#0ea5e9",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#ffffff",
];

const HIGHLIGHTS = ["#fde047", "#86efac", "#7dd3fc", "#fca5a5", "#f0abfc"];

const FAMILIES = [
  { value: "Helvetica", label: "Sans · Helvetica" },
  { value: "Times New Roman", label: "Serif · Times" },
  { value: "Courier New", label: "Mono · Courier" },
];

function applyToSelection(partial: {
  color?: string;
  strokeWidth?: number;
  fontSize?: number;
  fontFamily?: string;
}) {
  const id = useEditor.getState().currentPageId;
  if (id) getCanvasApi(id)?.applyStyle(partial);
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-zinc-100 px-4 py-4">
      <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
        {title}
      </div>
      {children}
    </div>
  );
}

export function PropertiesPanel() {
  const tool = useEditor((s) => s.tool);
  const color = useEditor((s) => s.color);
  const setColor = useEditor((s) => s.setColor);
  const strokeWidth = useEditor((s) => s.strokeWidth);
  const setStrokeWidth = useEditor((s) => s.setStrokeWidth);
  const fontSize = useEditor((s) => s.fontSize);
  const setFontSize = useEditor((s) => s.setFontSize);
  const fontFamily = useEditor((s) => s.fontFamily);
  const setFontFamily = useEditor((s) => s.setFontFamily);
  const highlightColor = useEditor((s) => s.highlightColor);
  const setHighlightColor = useEditor((s) => s.setHighlightColor);

  const showText = ["select", "add-text", "edit-text"].includes(tool);
  const showStroke = [
    "select",
    "draw",
    "rect",
    "ellipse",
    "line",
    "arrow",
  ].includes(tool);
  const isHighlight = tool === "highlight";

  const pickColor = (c: string) => {
    setColor(c);
    applyToSelection({ color: c });
  };
  const pickStroke = (n: number) => {
    setStrokeWidth(n);
    applyToSelection({ strokeWidth: n });
  };
  const changeFontSize = (n: number) => {
    const v = Math.max(6, Math.min(160, n));
    setFontSize(v);
    applyToSelection({ fontSize: v });
  };
  const pickFamily = (f: string) => {
    setFontFamily(f);
    applyToSelection({ fontFamily: f });
  };

  return (
    <aside className="hidden w-60 shrink-0 flex-col overflow-y-auto border-l border-zinc-200 bg-white lg:flex">
      {isHighlight ? (
        <Section title="Highlighter">
          <div className="flex flex-wrap gap-2">
            {HIGHLIGHTS.map((c) => (
              <button
                key={c}
                onClick={() => setHighlightColor(c)}
                className={`h-7 w-7 rounded-md transition ${
                  highlightColor === c
                    ? "ring-2 ring-zinc-400 ring-offset-1"
                    : "hover:scale-105"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        </Section>
      ) : (
        <Section title="Color">
          <div className="grid grid-cols-5 gap-2">
            {SWATCHES.map((c) => (
              <button
                key={c}
                onClick={() => pickColor(c)}
                className={`h-7 w-7 rounded-md border border-black/5 transition ${
                  color.toLowerCase() === c
                    ? "ring-2 ring-indigo-500 ring-offset-1"
                    : "hover:scale-105"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
            <input
              type="color"
              value={color}
              onChange={(e) => pickColor(e.target.value)}
              className="h-7 w-7 cursor-pointer rounded border border-zinc-200 bg-white p-0.5"
            />
            Custom
          </label>
        </Section>
      )}

      {showStroke && (
        <Section title="Stroke width">
          <div className="flex items-center gap-2">
            {[1, 2, 4, 6, 10].map((n) => (
              <button
                key={n}
                onClick={() => pickStroke(n)}
                className={`flex h-8 flex-1 items-center justify-center rounded-md border text-xs transition ${
                  strokeWidth === n
                    ? "border-indigo-500 bg-indigo-50 text-indigo-600"
                    : "border-zinc-200 text-zinc-500 hover:border-zinc-300"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </Section>
      )}

      {showText && (
        <Section title="Text">
          <div className="mb-3 flex items-center gap-2">
            <button
              onClick={() => changeFontSize(fontSize - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 hover:border-zinc-300"
            >
              <Minus size={14} />
            </button>
            <input
              type="number"
              value={fontSize}
              onChange={(e) => changeFontSize(parseInt(e.target.value) || 16)}
              className="h-8 w-full rounded-md border border-zinc-200 text-center text-sm tabular-nums focus:border-indigo-400 focus:outline-none"
            />
            <button
              onClick={() => changeFontSize(fontSize + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 hover:border-zinc-300"
            >
              <Plus size={14} />
            </button>
          </div>
          <select
            value={fontFamily}
            onChange={(e) => pickFamily(e.target.value)}
            className="h-8 w-full rounded-md border border-zinc-200 px-2 text-sm text-zinc-700 focus:border-indigo-400 focus:outline-none"
          >
            {FAMILIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </Section>
      )}

      <div className="px-4 py-4 text-[11px] leading-relaxed text-zinc-400">
        Tip: pick a tool, then draw on the page. Select the move tool to
        reposition or restyle anything you’ve added.
      </div>
    </aside>
  );
}
