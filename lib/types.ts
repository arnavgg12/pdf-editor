// Core domain types for the editor.

export type Tool =
  | "select"
  | "edit-text"
  | "add-text"
  | "draw"
  | "highlight"
  | "rect"
  | "ellipse"
  | "line"
  | "arrow"
  | "image"
  | "signature"
  | "whiteout"
  | "erase";

/** A source PDF that was opened or merged in. The pristine bytes are kept so
 *  we can re-load the original with pdf-lib at export time (untouched content
 *  is preserved perfectly — we only stamp edits on top). */
export interface LoadedDoc {
  id: string;
  name: string;
  bytes: Uint8Array;
}

/** One page in the working document. `pages` is an ordered list, so reordering,
 *  inserting and merging are just array operations. */
export interface EditorPage {
  id: string;
  /** "blank" for an inserted empty page, otherwise the source doc id. */
  docId: string | "blank";
  /** 0-based index of this page inside its source doc. */
  pageIndex: number;
  /** Displayed size in PDF points (already accounts for the file's own /Rotate). */
  width: number;
  height: number;
  /** The page's intrinsic rotation as stored in the file. */
  baseRotation: number;
  /** Extra rotation the user applied, in degrees (0 / 90 / 180 / 270). */
  rotation: number;
  /** Serialized fabric canvas holding every edit on this page. */
  fabricJSON: unknown | null;
}

export interface ToolMeta {
  id: Tool;
  label: string;
  hint: string;
}
