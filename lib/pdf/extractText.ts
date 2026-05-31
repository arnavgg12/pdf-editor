/* eslint-disable @typescript-eslint/no-explicit-any */
import { getPdfjs } from "./pdfjs";
import { getPdfDoc } from "./docRegistry";
import { chooseFont, type ExportFontKey } from "./fonts";

/** One editable line of existing PDF text, positioned in PDF points with a
 *  top-left origin (matching how pages are displayed). Adjacent runs on the
 *  same baseline are grouped so a whole line edits as a single unit. */
export interface TextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  fontFamily: string;
  displayFamily: string;
  exportKey: ExportFontKey;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
}

interface Run {
  str: string;
  x: number;
  xEnd: number;
  top: number;
  baseline: number;
  fh: number;
  family: string;
  bold: boolean;
  italic: boolean;
}

/** Resolve a font's real PostScript name (e.g. "Helvetica-Bold"), waiting for
 *  the page render to populate it if necessary. */
async function resolveFontName(page: any, id: string): Promise<string> {
  try {
    if (!page.commonObjs.has(id)) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (!done) {
            done = true;
            resolve();
          }
        };
        const timer = setTimeout(finish, 1200);
        try {
          page.commonObjs.get(id, () => {
            clearTimeout(timer);
            finish();
          });
        } catch {
          clearTimeout(timer);
          finish();
        }
      });
    }
    if (page.commonObjs.has(id)) {
      const f = page.commonObjs.get(id);
      return (f && (f.name || f.loadedName)) || "";
    }
  } catch {
    /* ignore */
  }
  return "";
}

export async function extractPageText(
  docId: string,
  pageIndex: number,
  rotation: number,
): Promise<TextItem[]> {
  if (docId === "blank") return [];
  const doc = getPdfDoc(docId);
  if (!doc) return [];
  const pdfjs = await getPdfjs();
  const page = await doc.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale: 1, rotation });
  const tc = await page.getTextContent();
  const styles: any = tc.styles || {};

  // Resolve real font names once per font id.
  const names: Record<string, string> = {};
  await Promise.all(
    Object.keys(styles).map(async (id) => {
      names[id] = await resolveFontName(page, id);
    }),
  );

  const runs: Run[] = [];
  for (const it of tc.items as any[]) {
    if (typeof it.str !== "string" || !it.str.trim()) continue;
    const tx = pdfjs.Util.transform(viewport.transform, it.transform);
    const fh = Math.hypot(tx[2], tx[3]);
    if (fh < 1) continue;
    const name = names[it.fontName] || styles[it.fontName]?.fontFamily || "";
    const family = name || "sans-serif";
    runs.push({
      str: it.str,
      x: tx[4],
      xEnd: tx[4] + (it.width || fh * it.str.length * 0.5),
      top: tx[5] - fh,
      baseline: tx[5],
      fh,
      family,
      bold: /bold|black|heavy|semibold|demi/i.test(name),
      italic: /italic|oblique/i.test(name),
    });
  }

  // Group adjacent runs on the same baseline into lines.
  runs.sort((a, b) => {
    const dy = Math.round(a.baseline / 3) - Math.round(b.baseline / 3);
    return dy !== 0 ? dy : a.x - b.x;
  });

  interface Group extends Run {
    bottom: number;
  }
  const groups: Group[] = [];
  for (const r of runs) {
    const g = groups[groups.length - 1];
    const sameLine =
      g &&
      Math.abs(g.baseline - r.baseline) < g.fh * 0.4 &&
      Math.abs(g.fh - r.fh) < 1.5 &&
      g.bold === r.bold &&
      g.italic === r.italic &&
      r.x >= g.xEnd - g.fh * 0.6 &&
      r.x <= g.xEnd + g.fh * 2;
    if (sameLine) {
      const gap = r.x - g.xEnd;
      const needSpace =
        gap > g.fh * 0.18 && !/\s$/.test(g.str) && !/^\s/.test(r.str);
      g.str += (needSpace ? " " : "") + r.str;
      g.xEnd = Math.max(g.xEnd, r.xEnd);
      g.top = Math.min(g.top, r.top);
      g.bottom = Math.max(g.bottom, r.top + r.fh);
    } else {
      groups.push({ ...r, bottom: r.top + r.fh });
    }
  }

  // Detect alignment from the page geometry: the left margin is the leftmost
  // text edge; right margin is mirrored. A line centered on the page center
  // (and indented from the left) is centered; flush-right + indented is right.
  const pageW = viewport.width;
  const marginL = groups.length ? Math.min(...groups.map((g) => g.x)) : 0;
  const marginR = pageW - marginL;
  const pageCenter = pageW / 2;

  return groups.map((g) => {
    const choice = chooseFont(g.family);
    const center = (g.x + g.xEnd) / 2;
    const tol = Math.max(5, g.fh * 0.7);
    let align: "left" | "center" | "right" = "left";
    if (g.x > marginL + tol) {
      if (Math.abs(center - pageCenter) < tol) align = "center";
      else if (Math.abs(g.xEnd - marginR) < tol) align = "right";
    }
    return {
      str: g.str,
      x: g.x,
      y: g.top,
      w: Math.max(g.xEnd - g.x, 6),
      h: Math.max(g.bottom - g.top, g.fh) * 1.05,
      fontSize: g.fh,
      fontFamily: g.family,
      displayFamily: choice.displayFamily,
      exportKey: choice.exportKey,
      bold: g.bold,
      italic: g.italic,
      align,
    };
  });
}
