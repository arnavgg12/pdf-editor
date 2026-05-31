/* eslint-disable @typescript-eslint/no-explicit-any */
// Export-side font reuse: pull a PDF's embedded font programs so edited text
// can be drawn in the document's *actual* font (exact metrics). Unlike display
// (@font-face), pdf-lib/fontkit accept raw subset fonts, so this works broadly.

const fontMaps = new Map<string, Map<string, Uint8Array>>(); // docId -> name -> bytes

export const normalizeFontName = (name: string): string =>
  (name || "")
    .replace(/^[A-Z]{6}\+/, "") // subset prefix
    .replace(/-[0-9]+$/, "") // pdf.js numeric suffix
    .toLowerCase();

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  try {
    const ds = new (globalThis as any).DecompressionStream("deflate");
    const ab = await new Response(
      new Blob([data as any]).stream().pipeThrough(ds),
    ).arrayBuffer();
    return new Uint8Array(ab);
  } catch {
    return data;
  }
}

function isSfnt(b: Uint8Array): boolean {
  if (b.length < 4) return false;
  const tag = (b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3];
  return (
    tag === 0x00010000 ||
    tag === 0x74727565 ||
    tag === 0x4f54544f ||
    tag === 0x74746366
  );
}

export async function ensureFontMap(
  docId: string,
  bytes: Uint8Array,
): Promise<Map<string, Uint8Array>> {
  if (fontMaps.has(docId)) return fontMaps.get(docId)!;
  const map = new Map<string, Uint8Array>();
  try {
    const { PDFDocument, PDFName, PDFDict, PDFArray, PDFRawStream } =
      await import("pdf-lib");
    const doc = await PDFDocument.load(bytes, {
      updateMetadata: false,
      throwOnInvalidObject: false,
    });
    const ctx = doc.context;
    for (const [, obj] of ctx.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFDict)) continue;
      const baseFontObj = obj.get(PDFName.of("BaseFont"));
      if (!baseFontObj) continue;
      const baseFont = baseFontObj.toString().replace(/^\//, "");

      let fd: any = null;
      const fdRef = obj.get(PDFName.of("FontDescriptor"));
      if (fdRef) fd = ctx.lookup(fdRef);
      if (!fd) {
        const df = obj.get(PDFName.of("DescendantFonts"));
        const dfArr = df ? ctx.lookup(df) : null;
        if (dfArr instanceof PDFArray) {
          const d0 = ctx.lookup(dfArr.get(0));
          if (d0 instanceof PDFDict)
            fd = ctx.lookup(d0.get(PDFName.of("FontDescriptor")));
        }
      }
      if (!(fd instanceof PDFDict)) continue;

      let stream: any = null;
      for (const k of ["FontFile2", "FontFile3", "FontFile"]) {
        const ff = fd.get(PDFName.of(k));
        if (ff) {
          stream = ctx.lookup(ff);
          break;
        }
      }
      if (!(stream instanceof PDFRawStream)) continue;

      const raw = stream.getContents();
      const filter = stream.dict.get(PDFName.of("Filter"));
      const data = (filter ? filter.toString() : "").includes("FlateDecode")
        ? await inflate(raw)
        : raw;
      if (!isSfnt(data)) continue; // bare CFF — skip (fall back to substitute)
      const key = normalizeFontName(baseFont);
      if (!map.has(key)) map.set(key, data);
    }
  } catch (err) {
    console.warn("[exportFonts] extraction failed", err);
  }
  fontMaps.set(docId, map);
  return map;
}

export function lookupFontBytes(
  docId: string,
  psName: string,
): Uint8Array | undefined {
  return fontMaps.get(docId)?.get(normalizeFontName(psName));
}
