// A varied test PDF: multiple fonts, sizes, and alignments — for verifying
// that edits match the original font, size, spacing, and alignment.
import { readFileSync, writeFileSync, existsSync } from "fs";
import pdfLib from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const { PDFDocument, rgb } = pdfLib;
const F = "C:\\Windows\\Fonts\\";
const pick = (names) => names.map((n) => F + n).find((p) => existsSync(p));

const doc = await PDFDocument.create();
doc.registerFontkit(fontkit);
const embed = async (file) =>
  file ? doc.embedFont(readFileSync(file), { subset: true }) : null;

const calibri = await embed(pick(["calibri.ttf"]));
const calibriB = await embed(pick(["calibrib.ttf"]));
const arial = await embed(pick(["arial.ttf"]));
const arialB = await embed(pick(["arialbd.ttf"]));
const times = await embed(pick(["times.ttf"]));
const timesB = await embed(pick(["timesbd.ttf"]));

const page = doc.addPage([612, 792]);
const W = 612;
const L = 72; // left margin
const R = 540; // right margin
const ink = rgb(0.1, 0.11, 0.14);

function left(text, font, size, y, color = ink) {
  page.drawText(text, { x: L, y, size, font, color });
}
function center(text, font, size, y, color = ink) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: (W - w) / 2, y, size, font, color });
}
function right(text, font, size, y, color = ink) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: R - w, y, size, font, color });
}

// Centered title (Times Bold 24)
center("Quarterly Business Review", timesB || times, 24, 720);
// Right-aligned date (Arial 11)
right("May 31, 2026", arial, 11, 690);
// Left heading (Calibri Bold 16)
left("Executive Summary", calibriB || calibri, 16, 655);
// Left body paragraph (Calibri 12)
const body = [
  "This paragraph is set in Calibri at twelve points. Editing any line here",
  "should keep the same font, the same size, and the same spacing so the",
  "replacement is indistinguishable from the surrounding text.",
];
let y = 632;
for (const l of body) { left(l, calibri, 12, y); y -= 18; }

// A Times line and an Arial line to test font detection
left("This line is Times New Roman at thirteen points.", times, 13, 575);
left("This line is Arial at thirteen points.", arial, 13, 553);

// Different sizes
left("Small print at 9pt.", calibri, 9, 525);
left("Body at 12pt.", calibri, 12, 505);
left("Subhead at 18pt.", calibriB || calibri, 18, 480);

// Centered footer
center("Confidential — Page 1 of 1", arial, 10, 60, rgb(0.45, 0.47, 0.5));

const bytes = await doc.save();
writeFileSync(new URL("../public/rich-sample.pdf", import.meta.url), bytes);
console.log("wrote public/rich-sample.pdf", bytes.length, "bytes");
