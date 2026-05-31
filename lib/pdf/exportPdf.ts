/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { getFabric } from "@/lib/fabric/fabric";
import { getCanvasApi } from "@/lib/fabric/registry";
import { useEditor } from "@/lib/store";
import { parseColor } from "@/lib/color";
import { chooseFont, standardFontKey, bundledFontFile } from "./fonts";
import { ensureFontMap, lookupFontBytes } from "./exportFonts";

const bundledBytesCache = new Map<string, Uint8Array>();
async function fetchBundledFont(file: string): Promise<Uint8Array> {
  if (!bundledBytesCache.has(file)) {
    const res = await fetch(`/fonts/${file}`);
    bundledBytesCache.set(file, new Uint8Array(await res.arrayBuffer()));
  }
  return bundledBytesCache.get(file)!;
}

// Fraction of the font size from the text box top down to the baseline — tuned
// so exported text sits where fabric renders it on screen.
const BASELINE_RATIO = 0.78;

export async function buildPdf(): Promise<Uint8Array> {
  const { pages, docs } = useEditor.getState();
  const fabric = await getFabric();
  const out = await PDFDocument.create();
  out.registerFontkit(fontkit);

  const srcCache = new Map<string, PDFDocument>();
  const getSrc = async (docId: string) => {
    if (!srcCache.has(docId)) {
      srcCache.set(docId, await PDFDocument.load(docs[docId].bytes));
    }
    return srcCache.get(docId)!;
  };

  const fontCache = new Map<string, PDFFont>();
  const getFont = async (
    exportKey: string,
    bold: boolean,
    italic: boolean,
  ): Promise<PDFFont> => {
    const cacheKey = `${exportKey}-${bold}-${italic}`;
    const cached = fontCache.get(cacheKey);
    if (cached) return cached;
    let font: PDFFont;
    if (exportKey === "carlito" || exportKey === "dejavu") {
      try {
        font = await out.embedFont(
          await fetchBundledFont(bundledFontFile(exportKey, bold, italic)),
          { subset: true },
        );
      } catch {
        font = await out.embedFont(StandardFonts.Helvetica);
      }
    } else {
      const name = standardFontKey(exportKey as any, bold, italic);
      font = await out.embedFont(
        (StandardFonts as any)[name] ?? StandardFonts.Helvetica,
      );
    }
    fontCache.set(cacheKey, font);
    return font;
  };

  // Embedded fonts pulled from the source PDF, cached per (doc, font).
  const embCache = new Map<string, PDFFont>();
  const getEmbedded = async (key: string, bytes: Uint8Array): Promise<PDFFont> => {
    const c = embCache.get(key);
    if (c) return c;
    const f = await out.embedFont(bytes, { subset: true });
    embCache.set(key, f);
    return f;
  };

  for (const ep of pages) {
    let page: PDFPage;
    if (ep.docId === "blank") {
      page = out.addPage([ep.width, ep.height]);
    } else {
      const src = await getSrc(ep.docId);
      const [copied] = await out.copyPages(src, [ep.pageIndex]);
      page = out.addPage(copied);
    }
    if (ep.rotation) {
      const cur = page.getRotation().angle;
      page.setRotation(degrees((cur + ep.rotation) % 360));
    }

    const api = getCanvasApi(ep.id);
    const canvas = api?.getCanvas?.() as any;
    if (!canvas) continue;
    if (ep.docId !== "blank" && docs[ep.docId]) {
      await ensureFontMap(ep.docId, docs[ep.docId].bytes);
    }
    const pageH = ep.height;
    const objects = canvas.getObjects();
    for (const obj of objects) {
      obj.setCoords?.();
      try {
        await drawObject(obj, page, pageH, fabric, getFont, ep.docId, getEmbedded);
      } catch (err) {
        console.error("[export] failed to draw object", obj?.type, err);
      }
    }
  }

  return out.save();
}

if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  (window as unknown as { __buildPdf?: unknown }).__buildPdf = buildPdf;
}

async function drawObject(
  obj: any,
  page: PDFPage,
  pageH: number,
  fabric: any,
  getFont: (
    exportKey: string,
    bold: boolean,
    italic: boolean,
  ) => Promise<PDFFont>,
  docId: string,
  getEmbedded: (key: string, bytes: Uint8Array) => Promise<PDFFont>,
) {
  const type = (obj.type || "").toLowerCase();
  const opacity = obj.opacity ?? 1;

  if (type === "i-text" || type === "text" || type === "textbox") {
    const fill = parseColor(obj.fill || "#000");
    const scaleY = obj.scaleY || 1;
    const size = (obj.fontSize || 16) * scaleY;
    const lineH = (obj.fontSize || 16) * (obj.lineHeight || 1.16) * scaleY;
    const tl = obj.aCoords?.tl ?? { x: obj.left, y: obj.top };
    const bold = obj.fontWeight === "bold" || Number(obj.fontWeight) >= 600;
    const italic = obj.fontStyle === "italic";
    const exportKey = obj.vellumExport || chooseFont(obj.fontFamily).exportKey;
    // Prefer the document's own embedded font (exact metrics) when it covers
    // every character; otherwise fall back to a metric-compatible substitute.
    let font: PDFFont | null = null;
    const ref = obj.vellumFontRef;
    if (ref && docId !== "blank") {
      const bytes = lookupFontBytes(docId, ref);
      if (bytes) {
        try {
          const f = await getEmbedded(`${docId}:${ref}`, bytes);
          if (fontCovers(f, String(obj.text ?? ""))) font = f;
        } catch {
          font = null;
        }
      }
    }
    if (!font) font = await getFont(exportKey, bold, italic);
    const lines: string[] =
      obj.textLines ?? String(obj.text ?? "").split("\n");
    const align = obj.textAlign || "left";
    const boxW = (obj.width || 0) * (obj.scaleX || 1);
    for (let i = 0; i < lines.length; i++) {
      const text = lines[i];
      if (!text) continue;
      const baseline = tl.y + i * lineH + size * BASELINE_RATIO;
      let xOff = 0;
      if (align === "center" || align === "right") {
        const lineW = font.widthOfTextAtSize(text, size);
        xOff = align === "center" ? (boxW - lineW) / 2 : boxW - lineW;
      }
      page.drawText(text, {
        x: tl.x + xOff,
        y: pageH - baseline,
        size,
        font,
        color: rgb(fill.r, fill.g, fill.b),
        opacity: fill.a * opacity,
      });
    }
    return;
  }

  if (type === "rect" || type === "image") {
    const tl = obj.aCoords?.tl ?? { x: obj.left, y: obj.top };
    const w = obj.getScaledWidth ? obj.getScaledWidth() : obj.width;
    const h = obj.getScaledHeight ? obj.getScaledHeight() : obj.height;
    const x = tl.x;
    const y = pageH - (tl.y + h);

    if (type === "image") {
      const src: string =
        obj.getSrc?.() || obj._element?.src || obj._originalElement?.src || "";
      if (src.startsWith("data:")) {
        const bytes = dataUrlToBytes(src);
        const img = src.includes("image/png")
          ? await page.doc.embedPng(bytes)
          : await page.doc.embedJpg(bytes);
        page.drawImage(img, { x, y, width: w, height: h, opacity });
      }
      return;
    }

    const fill = obj.fill && obj.fill !== "transparent" ? parseColor(obj.fill) : null;
    const stroke = obj.stroke ? parseColor(obj.stroke) : null;
    page.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
      opacity: fill ? fill.a * opacity : undefined,
      borderColor: stroke ? rgb(stroke.r, stroke.g, stroke.b) : undefined,
      borderWidth: stroke ? obj.strokeWidth || 1 : undefined,
      borderOpacity: stroke ? stroke.a * opacity : undefined,
    });
    return;
  }

  if (type === "ellipse") {
    const c = obj.getCenterPoint();
    const stroke = obj.stroke ? parseColor(obj.stroke) : null;
    const fill = obj.fill && obj.fill !== "transparent" ? parseColor(obj.fill) : null;
    page.drawEllipse({
      x: c.x,
      y: pageH - c.y,
      xScale: (obj.rx || 0) * (obj.scaleX || 1),
      yScale: (obj.ry || 0) * (obj.scaleY || 1),
      color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
      opacity: fill ? fill.a * opacity : undefined,
      borderColor: stroke ? rgb(stroke.r, stroke.g, stroke.b) : undefined,
      borderWidth: stroke ? obj.strokeWidth || 1 : undefined,
      borderOpacity: stroke ? stroke.a * opacity : undefined,
    });
    return;
  }

  if (type === "line") {
    const m = obj.calcTransformMatrix();
    const lp = obj.calcLinePoints();
    const p1 = fabric.util.transformPoint({ x: lp.x1, y: lp.y1 }, m);
    const p2 = fabric.util.transformPoint({ x: lp.x2, y: lp.y2 }, m);
    const stroke = parseColor(obj.stroke || "#000");
    page.drawLine({
      start: { x: p1.x, y: pageH - p1.y },
      end: { x: p2.x, y: pageH - p2.y },
      thickness: (obj.strokeWidth || 1) * (((obj.scaleX || 1) + (obj.scaleY || 1)) / 2),
      color: rgb(stroke.r, stroke.g, stroke.b),
      opacity: stroke.a * opacity,
    });
    return;
  }

  if (type === "path") {
    const d = pathToSvg(obj, fabric);
    const stroke = obj.stroke ? parseColor(obj.stroke) : null;
    const fill = obj.fill && obj.fill !== "transparent" && obj.fill !== "" ? parseColor(obj.fill) : null;
    const avgScale = ((obj.scaleX || 1) + (obj.scaleY || 1)) / 2;
    page.drawSvgPath(d, {
      x: 0,
      y: pageH,
      borderColor: stroke ? rgb(stroke.r, stroke.g, stroke.b) : undefined,
      borderWidth: stroke ? (obj.strokeWidth || 1) * avgScale : undefined,
      borderOpacity: stroke ? stroke.a * opacity : undefined,
      color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
      opacity: fill ? fill.a * opacity : undefined,
    });
    return;
  }
}

function pathToSvg(obj: any, fabric: any): string {
  const m = obj.calcTransformMatrix();
  const po = obj.pathOffset || { x: 0, y: 0 };
  let d = "";
  for (const seg of obj.path) {
    const cmd = seg[0];
    const nums: number[] = [];
    for (let i = 1; i < seg.length; i += 2) {
      const pt = fabric.util.transformPoint(
        { x: seg[i] - po.x, y: seg[i + 1] - po.y },
        m,
      );
      nums.push(round(pt.x), round(pt.y));
    }
    d += `${cmd} ${nums.join(" ")} `;
  }
  return d.trim();
}

const round = (n: number) => Math.round(n * 100) / 100;

/** True if the embedded font has a glyph for every character (so it won't draw
 *  .notdef boxes). Reaches into pdf-lib's fontkit font; defaults to true. */
function fontCovers(pdfFont: any, text: string): boolean {
  try {
    const fk = pdfFont?.embedder?.font;
    if (!fk || typeof fk.hasGlyphForCodePoint !== "function") return true;
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined && cp !== 32 && !fk.hasGlyphForCodePoint(cp))
        return false;
    }
    return true;
  } catch {
    return true;
  }
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
