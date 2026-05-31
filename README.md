# Vellum — Browser PDF Editor

Edit the **real text** inside a PDF — in the document's own font — then annotate, sign, and export a genuine PDF. Everything runs **client-side in your browser**; your file never leaves your device.

🔗 **Live:** https://pdf-editor-theta-eight.vercel.app

---

## What it does

- **Edit existing text** — click a line of the PDF's own text and retype it. Edits render in the document's font (Calibri shows as Calibri; a metric-compatible clone is used elsewhere), keep **bold/italic**, grab the **whole line** at once, and **reflow** as you type.
- **Add text** anywhere, with font, size, and color controls.
- **Draw & highlight** — freehand pen and highlighter.
- **Shapes** — rectangle, ellipse, line, arrow.
- **Images & signatures** — drop in an image, or draw a signature.
- **Whiteout / cover**, plus delete, recolor, move, and resize anything.
- **Undo / redo** and keyboard shortcuts.
- **Download a real PDF** — untouched content stays pixel-perfect; your edits are stamped on top with `pdf-lib`.

## How it works

| Concern | Library |
|---|---|
| Rendering & text extraction | [`pdf.js`](https://github.com/mozilla/pdf.js) |
| Annotation / object layer | [`fabric.js`](http://fabricjs.com/) |
| Writing the output PDF | [`pdf-lib`](https://pdf-lib.js.org/) + `@pdf-lib/fontkit` |
| App / state | Next.js (App Router) · React · Zustand · Tailwind |

Existing text is extracted with its exact position, size, and font, then handed to an editable overlay. On export, the original glyphs are covered and your new text is drawn in a font matched to the document (the bundled **Carlito** for Calibri, standard fonts otherwise).

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

The pdf.js worker lives in `public/pdf.worker.min.mjs` (version-matched to the installed `pdfjs-dist`).

## Honest limitations

This is the free, in-browser approach: **overlay editing**, not Acrobat-style content-stream rewriting.

- No full multi-page reflow — editing changes a line/paragraph, not the whole document flow.
- Edited text uses the document's font where possible, a metric-compatible clone otherwise (browsers can't load a PDF's embedded subset font directly).
- Scanned / image-only PDFs have no text layer to edit (OCR would be required first).

## License

Bundled fonts: **Carlito** (SIL OFL). App code: MIT.
