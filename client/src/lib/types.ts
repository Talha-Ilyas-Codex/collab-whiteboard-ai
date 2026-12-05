export type Tool = "select" | "hand" | "pen" | "eraser" | "rect" | "ellipse" | "arrow" | "text" | "sticky";
export type ItemType = "sticky" | "rect" | "ellipse" | "diamond" | "arrow" | "text" | "pen" | "frame";

export interface Point {
  x: number;
  y: number;
}
export interface View {
  x: number;
  y: number;
  scale: number;
}

/** One thing on the board. Stored as a plain object inside a Yjs Y.Map keyed by id. */
export interface Item {
  id: string;
  type: ItemType;
  x: number;
  y: number;
  /** For arrows, w/h are the vector from the start point to the end point (can be negative). */
  w: number;
  h: number;
  z: number;
  text?: string;
  color?: string;
  /** Pen strokes: flat [x0,y0,x1,y1,...] relative to (x,y). */
  points?: number[];
  /** Arrows: ids of the items they connect. */
  from?: string;
  to?: string;
}

export interface Peer {
  clientId: number;
  name: string;
  color: string;
  cursor: Point | null;
  selection: string[];
}

export type ConnStatus = "connecting" | "connected" | "offline";
