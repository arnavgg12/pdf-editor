// Generates a multi-page sample PDF with real text for testing the editor.
import { writeFileSync } from "fs";
import pdfLib from "pdf-lib";

const { PDFDocument, StandardFonts, rgb } = pdfLib;

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);

const ink = rgb(0.13, 0.15, 0.2);
const muted = rgb(0.42, 0.45, 0.5);
const accent = rgb(0.31, 0.27, 0.9);

function text(page, s, x, y, size, f = font, color = ink) {
  page.drawText(s, { x, y, size, font: f, color });
}

// Page 1 — a letter
{
  const p = doc.addPage([612, 792]);
  text(p, "Vellum Industries", 56, 720, 22, bold, accent);
  text(p, "1 Paper Lane, New Delhi 110001", 56, 700, 10, font, muted);
  text(p, "May 30, 2026", 56, 660, 11);
  text(p, "Dear Reader,", 56, 628, 12, bold);
  const lines = [
    "Thank you for trying Vellum. This sample document exists so you can",
    "test the editor on real text. Click the Edit Text tool, then click any",
    "line here to change its words. Add a signature, highlight a sentence,",
    "or drop in an image. When you are done, hit Download to get a real PDF.",
    "",
    "Every change you make is stamped onto the original file, so untouched",
    "text stays exactly as it was. We hope it feels effortless.",
  ];
  let y = 600;
  for (const l of lines) {
    if (l) text(p, l, 56, y, 12);
    y -= 22;
  }
  text(p, "Warm regards,", 56, y - 10, 12);
  text(p, "The Vellum Team", 56, y - 34, 12, bold);
}

// Page 2 — an invoice-like table
{
  const p = doc.addPage([612, 792]);
  text(p, "Invoice #2026-0142", 56, 720, 20, bold);
  text(p, "Billed to: Acme Corp", 56, 694, 11, font, muted);
  let y = 650;
  text(p, "Description", 56, y, 11, bold);
  text(p, "Qty", 380, y, 11, bold);
  text(p, "Amount", 470, y, 11, bold);
  p.drawLine({ start: { x: 56, y: y - 8 }, end: { x: 556, y: y - 8 }, thickness: 1, color: muted });
  const rows = [
    ["Design retainer", "1", "$2,400.00"],
    ["Editing license (annual)", "3", "$540.00"],
    ["Priority support", "1", "$199.00"],
  ];
  y -= 30;
  for (const [d, q, a] of rows) {
    text(p, d, 56, y, 11);
    text(p, q, 388, y, 11);
    text(p, a, 470, y, 11);
    y -= 26;
  }
  p.drawLine({ start: { x: 56, y: y + 6 }, end: { x: 556, y: y + 6 }, thickness: 1, color: muted });
  text(p, "Total", 380, y - 18, 12, bold);
  text(p, "$3,139.00", 470, y - 18, 12, bold, accent);
}

// Page 3 — a form
{
  const p = doc.addPage([612, 792]);
  text(p, "Sign-up Form", 56, 720, 20, bold);
  const fields = ["Full name", "Email address", "Company", "Role", "Signature"];
  let y = 660;
  for (const fLabel of fields) {
    text(p, fLabel, 56, y, 11, font, muted);
    p.drawLine({ start: { x: 56, y: y - 18 }, end: { x: 400, y: y - 18 }, thickness: 1, color: rgb(0.8, 0.8, 0.84) });
    y -= 60;
  }
}

const bytes = await doc.save();
writeFileSync(new URL("../public/sample.pdf", import.meta.url), bytes);
console.log("wrote public/sample.pdf:", bytes.length, "bytes,", doc.getPageCount(), "pages");
