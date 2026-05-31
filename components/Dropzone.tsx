"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, PenLine, Type, Layers } from "lucide-react";

export function Dropzone({
  onFile,
  loading,
}: {
  onFile: (file: File) => void;
  loading: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file && file.type === "application/pdf") onFile(file);
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-zinc-50 to-zinc-100 p-6">
      <div className="w-full max-w-xl text-center">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-bold text-white shadow-lg shadow-indigo-500/20">
            V
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Vellum — the PDF editor
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Edit real text, sign, annotate and rearrange pages. Everything runs
            in your browser — your file never leaves this device.
          </p>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`group flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 transition ${
            dragging
              ? "border-indigo-500 bg-indigo-50"
              : "border-zinc-300 bg-white hover:border-indigo-400 hover:bg-indigo-50/40"
          }`}
        >
          {loading ? (
            <>
              <Loader2 size={32} className="mb-3 animate-spin text-indigo-500" />
              <span className="text-sm font-medium text-zinc-600">
                Opening your PDF…
              </span>
            </>
          ) : (
            <>
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 transition group-hover:scale-105">
                <FileUp size={26} />
              </div>
              <span className="text-base font-semibold text-zinc-800">
                Drop a PDF here, or click to browse
              </span>
              <span className="mt-1 text-xs text-zinc-400">PDF files only</span>
            </>
          )}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="mt-8 flex items-center justify-center gap-6 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <Type size={14} /> Edit text
          </span>
          <span className="flex items-center gap-1.5">
            <PenLine size={14} /> Sign &amp; annotate
          </span>
          <span className="flex items-center gap-1.5">
            <Layers size={14} /> Reorder pages
          </span>
        </div>
      </div>
    </div>
  );
}
