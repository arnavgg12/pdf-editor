// Lets toolbar-level actions (insert image, add signature, delete selection)
// reach the live fabric canvas of a specific page without prop drilling.

export interface TextEditSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  displayFamily: string;
  exportKey: string;
  text: string;
  coverColor: string;
  textColor: string;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  /** Original PostScript font name, for reusing the embedded font on export. */
  fontRef?: string;
}

export interface StylePartial {
  color?: string;
  strokeWidth?: number;
  fontSize?: number;
  fontFamily?: string;
}

export interface FabricApi {
  addImage: (dataUrl: string) => void;
  addTextEdit: (spec: TextEditSpec) => void;
  applyStyle: (partial: StylePartial) => void;
  deleteActive: () => void;
  hasSelection: () => boolean;
  /** Live fabric.Canvas — used by the exporter to read object transforms. */
  getCanvas: () => unknown;
}

const reg = new Map<string, FabricApi>();

export const registerCanvas = (id: string, api: FabricApi) => reg.set(id, api);
export const unregisterCanvas = (id: string) => reg.delete(id);
export const getCanvasApi = (id: string): FabricApi | undefined => reg.get(id);

if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  (window as unknown as { __getCanvasApi?: unknown }).__getCanvasApi =
    getCanvasApi;
}
