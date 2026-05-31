import type { TextItem } from "./extractText";

type RGB = [number, number, number];

const lum = ([r, g, b]: RGB) => 0.299 * r + 0.587 * g + 0.114 * b;
const toHex = ([r, g, b]: RGB) =>
  "#" +
  [r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
    .join("");

/** Sample the rendered bitmap to guess the background colour behind a text run
 *  (for the cover rectangle) and the text's ink colour (for the replacement). */
export function sampleColors(
  bitmap: HTMLCanvasElement,
  item: TextItem,
  pageWidthPoints: number,
  zoom: number,
): { bg: string; text: string } {
  const ctx = bitmap.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { bg: "#ffffff", text: "#111111" };
  const scale = (bitmap.width / (pageWidthPoints * zoom)) * zoom; // pts -> bitmap px
  const cx = (v: number) => Math.max(0, Math.min(bitmap.width - 1, Math.round(v * scale)));
  const cy = (v: number) => Math.max(0, Math.min(bitmap.height - 1, Math.round(v * scale)));

  const pixel = (x: number, y: number): RGB => {
    const d = ctx.getImageData(x, y, 1, 1).data;
    return [d[0], d[1], d[2]];
  };

  // Background: probe just outside the text band, keep the lightest.
  const midY = item.y + item.h / 2;
  const probes: Array<[number, number]> = [
    [item.x - 3, midY],
    [item.x + item.w + 3, midY],
    [item.x + item.w / 2, item.y - 3],
    [item.x + item.w / 2, item.y + item.h + 3],
  ];
  let bg: RGB = [255, 255, 255];
  let bestLum = -1;
  for (const [px, py] of probes) {
    const c = pixel(cx(px), cy(py));
    const l = lum(c);
    if (l > bestLum) {
      bestLum = l;
      bg = c;
    }
  }

  // Text colour: scan a grid inside the box, average the pixels clearly darker
  // than the background.
  const x0 = cx(item.x);
  const y0 = cy(item.y);
  const x1 = cx(item.x + item.w);
  const y1 = cy(item.y + item.h);
  const stepX = Math.max(1, Math.floor((x1 - x0) / 28));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 14));
  const bgLum = lum(bg);
  // Keep the darkest ink pixel — anti-aliased edges would otherwise wash the
  // colour toward the background.
  let text: RGB = [17, 17, 17];
  let darkest = Infinity;
  let found = false;
  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      const c = pixel(x, y);
      const l = lum(c);
      if (bgLum - l > 40 && l < darkest) {
        darkest = l;
        text = c;
        found = true;
      }
    }
  }
  if (!found) text = [17, 17, 17];
  return { bg: toHex(bg), text: toHex(text) };
}
