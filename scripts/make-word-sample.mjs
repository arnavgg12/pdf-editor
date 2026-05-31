// Builds a realistic "exported from Word" PDF that EMBEDS a real font (Calibri
// if present, else Arial/Times) so we can test reusing the PDF's own font.
import { readFileSync, writeFileSync, existsSync } from "fs";
import pdfLib from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const { PDFDocument, rgb } = pdfLib;

function pick(paths) {
  return paths.find((p) => existsSync(p));
}

const regPath = pick([
  "C:\\Windows\\Fonts\\calibri.ttf",
  "C:\\Windows\\Fonts\\arial.ttf",
  "C:\\Windows\\Fonts\\times.ttf",
]);
const boldPath = pick([
  "C:\\Windows\\Fonts\\calibrib.ttf",
  "C:\\Windows\\Fonts\\arialbd.ttf",
  "C:\\Windows\\Fonts\\timesbd.ttf",
]);

if (!regPath) {
  console.error("No system TTF found to embed.");
  process.exit(1);
}

const doc = await PDFDocument.create();
doc.registerFontkit(fontkit);
const reg = await doc.embedFont(readFileSync(regPath), { subset: true });
const bold = boldPath
  ? await doc.embedFont(readFileSync(boldPath), { subset: true })
  : reg;

const ink = rgb(0.11, 0.12, 0.15);
const page = doc.addPage([612, 792]);
page.drawText("Project Proposal", { x: 72, y: 720, size: 26, font: bold, color: ink });
page.drawText("Prepared by the Product Team · May 2026", {
  x: 72, y: 696, size: 11, font: reg, color: rgb(0.4, 0.42, 0.46),
});

const paras = [
  "This document was exported from Word and embeds its real font.",
  "You should be able to click directly into this paragraph, place a",
  "cursor between any two letters, and edit the words — while the text",
  "keeps the very same typeface it already has on the page.",
  "",
  "That is the difference between true editing and pasting a box on top.",
];
let y = 656;
for (const line of paras) {
  if (line) page.drawText(line, { x: 72, y, size: 13, font: reg, color: ink });
  y -= 22;
}

page.drawText("Summary", { x: 72, y: y - 12, size: 16, font: bold, color: ink });
page.drawText("Change this heading and the line below to see font reuse.", {
  x: 72, y: y - 34, size: 12, font: reg, color: ink,
});

const bytes = await doc.save();
writeFileSync(new URL("../public/word-sample.pdf", import.meta.url), bytes);
console.log(
  `wrote public/word-sample.pdf (${bytes.length} bytes) embedding ${regPath.split("\\").pop()}`,
);
