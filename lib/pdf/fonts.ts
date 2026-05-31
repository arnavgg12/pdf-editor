// Map a PDF font (by its PostScript/base name) to:
//   - a CSS font stack for on-screen editing (prefers the real system font,
//     falls back to a bundled metric-compatible clone)
//   - an export font key (what we embed/use in the output PDF)

export type ExportFontKey =
  | "carlito"
  | "dejavu"
  | "helvetica"
  | "times"
  | "courier";

export interface FontChoice {
  displayFamily: string;
  exportKey: ExportFontKey;
  bold: boolean;
  italic: boolean;
}

export function chooseFont(name?: string, fallback?: string): FontChoice {
  const s = (name || fallback || "").toLowerCase();
  const bold = /bold|black|heavy|semibold|demi|[-, ]bd/.test(s);
  const italic = /italic|oblique/.test(s);

  const mk = (displayFamily: string, exportKey: ExportFontKey): FontChoice => ({
    displayFamily,
    exportKey,
    bold,
    italic,
  });

  if (s.includes("dejavu") || s.includes("bitstream vera")) {
    if (s.includes("mono"))
      return mk(`"DejaVu Sans Mono", "Courier New", monospace`, "courier");
    if (s.includes("serif"))
      return mk(`"DejaVu Serif", Georgia, serif`, "times");
    return mk(`"DejaVu Sans", Verdana, sans-serif`, "dejavu");
  }
  if (s.includes("calibri"))
    return mk(`"Calibri", "Carlito", system-ui, sans-serif`, "carlito");
  if (s.includes("cambria"))
    return mk(`"Cambria", Georgia, "Times New Roman", serif`, "times");
  if (s.includes("georgia"))
    return mk(`Georgia, "Times New Roman", serif`, "times");
  if (
    s.includes("times") ||
    s.includes("roman") ||
    (s.includes("serif") && !s.includes("sans"))
  )
    return mk(`"Times New Roman", Times, serif`, "times");
  if (s.includes("courier") || s.includes("consol") || s.includes("mono"))
    return mk(`"Courier New", Consolas, monospace`, "courier");
  if (
    s.includes("arial") ||
    s.includes("helvetica") ||
    s.includes("verdana") ||
    s.includes("segoe") ||
    s.includes("tahoma") ||
    s.includes("sans")
  )
    return mk(`"Arial", "Helvetica Neue", Helvetica, sans-serif`, "helvetica");

  // Unknown: Carlito is a clean neutral sans that reads well as a default.
  return mk(`"Carlito", system-ui, sans-serif`, "carlito");
}

/** pdf-lib StandardFonts key for the non-Carlito export fonts. */
export function standardFontKey(
  exportKey: ExportFontKey,
  bold: boolean,
  italic: boolean,
): string {
  if (exportKey === "times") {
    if (bold && italic) return "TimesRomanBoldItalic";
    if (bold) return "TimesRomanBold";
    if (italic) return "TimesRomanItalic";
    return "TimesRoman";
  }
  if (exportKey === "courier") {
    if (bold && italic) return "CourierBoldOblique";
    if (bold) return "CourierBold";
    if (italic) return "CourierOblique";
    return "Courier";
  }
  if (bold && italic) return "HelveticaBoldOblique";
  if (bold) return "HelveticaBold";
  if (italic) return "HelveticaOblique";
  return "Helvetica";
}

/** Bundled TTF filename for an embeddable family + weight/style. */
export function bundledFontFile(
  key: "carlito" | "dejavu",
  bold: boolean,
  italic: boolean,
): string {
  if (key === "dejavu") {
    if (bold && italic) return "DejaVuSans-BoldOblique.ttf";
    if (bold) return "DejaVuSans-Bold.ttf";
    if (italic) return "DejaVuSans-Oblique.ttf";
    return "DejaVuSans.ttf";
  }
  if (bold && italic) return "Carlito-BoldItalic.ttf";
  if (bold) return "Carlito-Bold.ttf";
  if (italic) return "Carlito-Italic.ttf";
  return "Carlito-Regular.ttf";
}
