/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef } from "react";
import { getFabric } from "@/lib/fabric/fabric";
import {
  registerCanvas,
  unregisterCanvas,
  type TextEditSpec,
} from "@/lib/fabric/registry";
import { useEditor } from "@/lib/store";
import { hexToRgba } from "@/lib/color";
import type { EditorPage, Tool } from "@/lib/types";

const SHAPE_TOOLS = ["rect", "ellipse", "line", "arrow", "whiteout"];

export function AnnotationLayer({
  page,
  zoom,
}: {
  page: EditorPage;
  zoom: number;
}) {
  const elRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<any>(null);
  const fabricRef = useRef<any>(null);
  const loadingRef = useRef(false);
  const commitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tool = useEditor((s) => s.tool);
  const color = useEditor((s) => s.color);
  const strokeWidth = useEditor((s) => s.strokeWidth);
  const fontSize = useEditor((s) => s.fontSize);
  const fontFamily = useEditor((s) => s.fontFamily);
  const highlightColor = useEditor((s) => s.highlightColor);
  const restoreNonce = useEditor((s) => s.restoreNonce);

  const styleRef = useRef({
    tool,
    color,
    strokeWidth,
    fontSize,
    fontFamily,
    highlightColor,
  });
  styleRef.current = {
    tool,
    color,
    strokeWidth,
    fontSize,
    fontFamily,
    highlightColor,
  };

  function persist(commit: boolean) {
    const c = canvasRef.current;
    if (!c || loadingRef.current) return;
    const json = c.toObject(["vellumType", "vellumExport", "vellumFontRef"]);
    useEditor.getState().updatePageJSON(page.id, json);
    if (commit) {
      if (commitTimer.current) clearTimeout(commitTimer.current);
      commitTimer.current = setTimeout(
        () => useEditor.getState().commit(),
        350,
      );
    }
  }

  function applyTool(canvas: any, t: Tool) {
    const fabric = fabricRef.current;
    if (!fabric) return;
    const s = styleRef.current;
    canvas.isDrawingMode = false;
    canvas.selection = t === "select";
    canvas.defaultCursor = t === "select" ? "default" : "crosshair";
    if (t !== "select") canvas.discardActiveObject();
    const interactive = t === "select";
    canvas.forEachObject((o: any) => {
      o.selectable = interactive;
      o.evented = interactive || t === "erase";
      if (o.type === "i-text" || o.type === "textbox") o.editable = interactive;
    });
    canvas.skipTargetFind = !(t === "select" || t === "erase");
    if (t === "draw" || t === "highlight") {
      canvas.isDrawingMode = true;
      const brush = new fabric.PencilBrush(canvas);
      if (t === "draw") {
        brush.color = s.color;
        brush.width = s.strokeWidth;
      } else {
        brush.color = hexToRgba(s.highlightColor, 0.4);
        brush.width = 16;
        brush.strokeLineCap = "round";
      }
      canvas.freeDrawingBrush = brush;
    }
    canvas.requestRenderAll();
  }

  function makeShape(t: Tool, x: number, y: number) {
    const fabric = fabricRef.current;
    const s = styleRef.current;
    if (t === "rect")
      return new fabric.Rect({
        left: x,
        top: y,
        width: 0,
        height: 0,
        fill: "transparent",
        stroke: s.color,
        strokeWidth: s.strokeWidth,
        strokeUniform: true,
        rx: 1,
        ry: 1,
      });
    if (t === "whiteout")
      return new fabric.Rect({
        left: x,
        top: y,
        width: 0,
        height: 0,
        fill: "#ffffff",
        stroke: null,
        strokeWidth: 0,
        vellumType: "whiteout",
      });
    if (t === "ellipse")
      return new fabric.Ellipse({
        left: x,
        top: y,
        rx: 0,
        ry: 0,
        fill: "transparent",
        stroke: s.color,
        strokeWidth: s.strokeWidth,
        strokeUniform: true,
      });
    if (t === "line" || t === "arrow")
      return new fabric.Line([x, y, x, y], {
        stroke: s.color,
        strokeWidth: s.strokeWidth,
        strokeUniform: true,
        strokeLineCap: "round",
        vellumType: t,
      });
    return null;
  }

  function resizeShape(o: any, x0: number, y0: number, x1: number, y1: number) {
    if (o.type === "line") {
      o.set({ x2: x1, y2: y1 });
      return;
    }
    const left = Math.min(x0, x1);
    const top = Math.min(y0, y1);
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    if (o.type === "ellipse") o.set({ left, top, rx: w / 2, ry: h / 2 });
    else o.set({ left, top, width: w, height: h });
    o.setCoords();
  }

  function tooSmall(o: any) {
    if (o.type === "line")
      return Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 4;
    return (o.width || 0) < 4 && (o.height || 0) < 4 && (o.rx || 0) < 2;
  }

  function arrowPath(x1: number, y1: number, x2: number, y2: number, sw: number) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.max(7, sw * 3.2);
    const a1 = angle - Math.PI / 7;
    const a2 = angle + Math.PI / 7;
    return `M ${x1} ${y1} L ${x2} ${y2} L ${x2 - head * Math.cos(a1)} ${
      y2 - head * Math.sin(a1)
    } M ${x2} ${y2} L ${x2 - head * Math.cos(a2)} ${y2 - head * Math.sin(a2)}`;
  }

  function addText(x: number, y: number) {
    const fabric = fabricRef.current;
    const canvas = canvasRef.current;
    const s = styleRef.current;
    const it = new fabric.IText("Text", {
      left: x,
      top: y,
      fontSize: s.fontSize,
      fill: s.color,
      fontFamily: s.fontFamily,
      editable: true,
    });
    canvas.add(it);
    canvas.setActiveObject(it);
    it.enterEditing();
    it.selectAll();
    persist(true);
    useEditor.getState().setTool("select");
  }

  async function addImage(dataUrl: string) {
    const fabric = fabricRef.current;
    const canvas = canvasRef.current;
    if (!fabric || !canvas) return;
    const img = await fabric.FabricImage.fromURL(dataUrl);
    const pg = useEditor.getState().pages.find((p) => p.id === page.id) ?? page;
    const maxW = pg.width * 0.6;
    const maxH = pg.height * 0.6;
    const scale = Math.min(maxW / img.width, maxH / img.height, 1);
    img.set({
      left: pg.width * 0.2,
      top: pg.height * 0.25,
      scaleX: scale,
      scaleY: scale,
    });
    canvas.add(img);
    canvas.setActiveObject(img);
    persist(true);
    useEditor.getState().setTool("select");
  }

  function addTextEdit(spec: TextEditSpec) {
    const fabric = fabricRef.current;
    const canvas = canvasRef.current;
    if (!fabric || !canvas) return;
    const cover = new fabric.Rect({
      left: spec.x - 1.5,
      top: spec.y - 1.5,
      width: spec.w + 4,
      height: spec.h + 3,
      fill: spec.coverColor,
      stroke: null,
      strokeWidth: 0,
      vellumType: "whiteout",
    });
    // Anchor by alignment so the edit grows the right way (centered stays
    // centered, right-aligned grows leftward).
    const align = spec.align || "left";
    let originX = "left";
    let boxLeft = spec.x;
    if (align === "center") {
      originX = "center";
      boxLeft = spec.x + spec.w / 2;
    } else if (align === "right") {
      originX = "right";
      boxLeft = spec.x + spec.w;
    }
    // Textbox wraps as you type → reflow within the line's width.
    const text = new fabric.Textbox(spec.text, {
      left: boxLeft,
      top: spec.y,
      originX,
      originY: "top",
      width: spec.w + 3,
      fontSize: spec.fontSize,
      fill: spec.textColor,
      fontFamily: spec.displayFamily,
      fontWeight: spec.bold ? "bold" : "normal",
      fontStyle: spec.italic ? "italic" : "normal",
      textAlign: align,
      lineHeight: 1.16,
      editable: true,
      vellumExport: spec.exportKey,
      vellumFontRef: spec.fontRef,
    });
    canvas.add(cover);
    canvas.add(text);
    canvas.setActiveObject(text);
    // Canvas doesn't wait for web fonts — explicitly load the typeface and
    // redraw so the edit shows in the right font (not the fallback).
    const fam = (spec.displayFamily.match(/"([^"]+)"/) || [])[1];
    if (fam && typeof document !== "undefined" && document.fonts?.load) {
      const style = `${spec.italic ? "italic " : ""}${
        spec.bold ? "bold " : ""
      }${Math.round(spec.fontSize)}px "${fam}"`;
      document.fonts
        .load(style)
        .then(() => canvas.requestRenderAll())
        .catch(() => {});
    }
    text.enterEditing();
    const len = (spec.text || "").length;
    try {
      text.setSelectionStart(len);
      text.setSelectionEnd(len);
    } catch {
      /* noop */
    }
    persist(true);
  }

  function deleteActive() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const objs = canvas.getActiveObjects?.() ?? [];
    if (objs.length) {
      objs.forEach((o: any) => canvas.remove(o));
      canvas.discardActiveObject();
      persist(true);
    }
  }

  function applyStyle(p: {
    color?: string;
    strokeWidth?: number;
    fontSize?: number;
    fontFamily?: string;
  }) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const objs = canvas.getActiveObjects?.() ?? [];
    if (!objs.length) return;
    for (const o of objs) {
      const t = (o.type || "").toLowerCase();
      const isText = t === "i-text" || t === "textbox" || t === "text";
      if (p.color !== undefined) {
        if (isText) o.set("fill", p.color);
        else if (t === "rect" && o.vellumType === "whiteout") o.set("fill", p.color);
        else o.set("stroke", p.color);
      }
      if (p.strokeWidth !== undefined && !isText) o.set("strokeWidth", p.strokeWidth);
      if (p.fontSize !== undefined && isText) o.set("fontSize", p.fontSize);
      if (p.fontFamily !== undefined && isText) o.set("fontFamily", p.fontFamily);
    }
    canvas.requestRenderAll();
    persist(true);
  }

  function attachHandlers(canvas: any) {
    const fabric = fabricRef.current;
    let isDown = false;
    let startX = 0;
    let startY = 0;
    let current: any = null;

    canvas.on("path:created", () => persist(true));
    canvas.on("object:modified", () => persist(true));
    canvas.on("object:removed", () => persist(true));
    canvas.on("text:editing:exited", () => persist(true));

    canvas.on("mouse:down", (opt: any) => {
      const t = styleRef.current.tool;
      if (t === "select") return;
      const p = opt.scenePoint ?? canvas.getScenePoint(opt.e);
      if (t === "erase") {
        if (opt.target) {
          canvas.remove(opt.target);
          persist(true);
        }
        return;
      }
      if (t === "add-text") {
        addText(p.x, p.y);
        return;
      }
      if (SHAPE_TOOLS.includes(t)) {
        isDown = true;
        startX = p.x;
        startY = p.y;
        current = makeShape(t, p.x, p.y);
        if (current) canvas.add(current);
      }
    });

    canvas.on("mouse:move", (opt: any) => {
      if (!isDown || !current) return;
      const p = opt.scenePoint ?? canvas.getScenePoint(opt.e);
      resizeShape(current, startX, startY, p.x, p.y);
      canvas.requestRenderAll();
    });

    canvas.on("mouse:up", () => {
      if (!isDown) return;
      isDown = false;
      const c = current;
      current = null;
      if (!c) return;
      if (tooSmall(c)) {
        canvas.remove(c);
        return;
      }
      if (c.vellumType === "arrow" && c.type === "line") {
        const s = styleRef.current;
        canvas.remove(c);
        const path = new fabric.Path(
          arrowPath(c.x1, c.y1, c.x2, c.y2, s.strokeWidth),
          {
            stroke: s.color,
            strokeWidth: s.strokeWidth,
            fill: "",
            strokeLineCap: "round",
            strokeLineJoin: "round",
            vellumType: "arrow",
          },
        );
        canvas.add(path);
        canvas.setActiveObject(path);
        persist(true);
        return;
      }
      c.setCoords();
      canvas.setActiveObject(c);
      persist(true);
    });
  }

  // init once per page
  useEffect(() => {
    let disposed = false;
    (async () => {
      const fabric = await getFabric();
      if (disposed) return;
      fabricRef.current = fabric;
      const el = elRef.current;
      if (!el) return;
      const canvas = new fabric.Canvas(el, {
        selection: true,
        preserveObjectStacking: true,
        stopContextMenu: true,
        fireRightClick: false,
        enableRetinaScaling: true,
      });
      canvasRef.current = canvas;
      if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
        const w = window as any;
        (w.__fabric ||= {})[page.id] = canvas;
      }
      canvas.setDimensions({ width: page.width * zoom, height: page.height * zoom });
      canvas.setZoom(zoom);

      const pg = useEditor.getState().pages.find((p) => p.id === page.id);
      if (pg?.fabricJSON) {
        loadingRef.current = true;
        try {
          await canvas.loadFromJSON(pg.fabricJSON);
        } finally {
          loadingRef.current = false;
        }
        canvas.requestRenderAll();
      }

      attachHandlers(canvas);
      applyTool(canvas, styleRef.current.tool);
      registerCanvas(page.id, {
        addImage,
        addTextEdit,
        applyStyle,
        deleteActive,
        hasSelection: () => !!canvasRef.current?.getActiveObject?.(),
        getCanvas: () => canvasRef.current,
      });
    })();
    return () => {
      disposed = true;
      unregisterCanvas(page.id);
      if (commitTimer.current) clearTimeout(commitTimer.current);
      try {
        canvasRef.current?.dispose();
      } catch {
        /* noop */
      }
      canvasRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  // zoom changes
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.setDimensions({ width: page.width * zoom, height: page.height * zoom });
    c.setZoom(zoom);
    c.requestRenderAll();
  }, [zoom, page.width, page.height]);

  // tool / style changes
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    applyTool(c, tool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, color, strokeWidth, highlightColor, fontSize, fontFamily]);

  // undo / redo / page-op restores
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || restoreNonce === 0) return;
    (async () => {
      const pg = useEditor.getState().pages.find((p) => p.id === page.id);
      loadingRef.current = true;
      try {
        if (pg?.fabricJSON) await c.loadFromJSON(pg.fabricJSON);
        else c.clear();
      } finally {
        loadingRef.current = false;
      }
      applyTool(c, styleRef.current.tool);
      c.requestRenderAll();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoreNonce]);

  return (
    <canvas
      ref={elRef}
      className="absolute left-0 top-0"
      data-annotation-page={page.id}
    />
  );
}
