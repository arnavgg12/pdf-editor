// Can we pull the embedded font program back out of a PDF? (display + export)
import { readFileSync } from "fs";
import { inflateSync } from "node:zlib";
import pdfLib from "pdf-lib";

const { PDFDocument, PDFName, PDFDict, PDFRawStream } = pdfLib;

const bytes = readFileSync(new URL("../public/word-sample.pdf", import.meta.url));
const doc = await PDFDocument.load(bytes);
const ctx = doc.context;

const sig = (u8) =>
  Array.from(u8.slice(0, 4))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(" ");

const results = [];
for (const [, obj] of ctx.enumerateIndirectObjects()) {
  if (!(obj instanceof PDFDict)) continue;
  const base = obj.get(PDFName.of("BaseFont"));
  const fd = obj.get(PDFName.of("FontDescriptor"));
  // Direct font descriptor?
  for (const key of ["FontFile2", "FontFile3", "FontFile"]) {
    const ff = obj.get(PDFName.of(key));
    if (!ff) continue;
    const stream = ctx.lookup(ff);
    if (!(stream instanceof PDFRawStream)) continue;
    let raw = stream.getContents();
    const filter = stream.dict.get(PDFName.of("Filter"));
    const filterName = filter ? filter.toString() : "";
    let decoded = raw;
    if (filterName.includes("FlateDecode")) {
      try { decoded = new Uint8Array(inflateSync(raw)); } catch (e) { decoded = raw; }
    }
    results.push({
      key,
      filter: filterName,
      rawLen: raw.length,
      decodedLen: decoded.length,
      signature: sig(decoded),
    });
  }
  // Font dict pointing at descriptor
  if (base && fd) {
    results.push({ fontDict: base.toString() });
  }
}
console.log(JSON.stringify(results, null, 2));
