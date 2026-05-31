import { getPdfjs } from "./pdfjs";
import { putPdfDoc } from "./docRegistry";
import { uid } from "../util";
import type { LoadedDoc, EditorPage } from "../types";

/** Read a File into a working document: registers the pdf.js proxy for
 *  rendering and returns metadata + an ordered page list. A pristine copy of
 *  the bytes is retained for pdf-lib export. */
export async function loadPdfFile(
  file: File,
): Promise<{ doc: LoadedDoc; pages: EditorPage[] }> {
  const pdfjs = await getPdfjs();
  const buf = await file.arrayBuffer();
  // Keep one pristine copy; pdf.js may transfer/detach the buffer it parses,
  // so give it its own copy.
  const bytes = new Uint8Array(buf.slice(0));
  const proxy = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) })
    .promise;

  const docId = uid();
  putPdfDoc(docId, proxy);
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    (window as unknown as { __pdfdoc?: unknown }).__pdfdoc = proxy;
  }

  const pages: EditorPage[] = [];
  for (let i = 1; i <= proxy.numPages; i++) {
    const page = await proxy.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    pages.push({
      id: uid(),
      docId,
      pageIndex: i - 1,
      width: vp.width,
      height: vp.height,
      baseRotation: page.rotate || 0,
      rotation: 0,
      fabricJSON: null,
    });
  }

  return { doc: { id: docId, name: file.name, bytes }, pages };
}
