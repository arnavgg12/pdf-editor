/** Small id good enough for React keys and in-memory registries. */
export function uid(): string {
  return (
    Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
  );
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Trigger a browser download for the given bytes. */
export function downloadBytes(bytes: Uint8Array, filename: string, type = "application/pdf") {
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  const blob = new Blob([ab], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** "report.pdf" -> "report (edited).pdf" */
export function suffixFilename(name: string, suffix: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return `${name} ${suffix}`;
  return `${name.slice(0, dot)} ${suffix}${name.slice(dot)}`;
}
