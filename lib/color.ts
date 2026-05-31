export interface Rgba {
  r: number; // 0..1
  g: number;
  b: number;
  a: number;
}

/** Parse "#rgb", "#rrggbb", "rgb(...)" or "rgba(...)" into 0..1 components. */
export function parseColor(input: string | null | undefined): Rgba {
  if (!input) return { r: 0, g: 0, b: 0, a: 1 };
  const s = input.trim();
  if (s.startsWith("#")) {
    let h = s.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return {
      r: ((n >> 16) & 255) / 255,
      g: ((n >> 8) & 255) / 255,
      b: (n & 255) / 255,
      a: 1,
    };
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const parts = m[1].split(",").map((p) => parseFloat(p.trim()));
    return {
      r: (parts[0] || 0) / 255,
      g: (parts[1] || 0) / 255,
      b: (parts[2] || 0) / 255,
      a: parts[3] === undefined ? 1 : parts[3],
    };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

export function hexToRgba(hex: string, alpha = 1): string {
  const c = parseColor(hex);
  return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(
    c.b * 255,
  )}, ${alpha})`;
}
