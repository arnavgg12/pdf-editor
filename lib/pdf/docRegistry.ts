// pdf.js document proxies are live, non-serializable objects, so they live here
// in a module-level registry keyed by doc id rather than in the zustand store
// (which we snapshot for undo/redo). Components look proxies up by page.docId.

import type { PDFDocumentProxy } from "./pdfjs";

const registry = new Map<string, PDFDocumentProxy>();

export function putPdfDoc(id: string, doc: PDFDocumentProxy) {
  registry.set(id, doc);
}

export function getPdfDoc(id: string): PDFDocumentProxy | undefined {
  return registry.get(id);
}

export function hasPdfDoc(id: string): boolean {
  return registry.has(id);
}
