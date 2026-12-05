import type { Item } from "./types";

export interface AiNode {
  id: string;
  type: "sticky" | "text" | "rect" | "ellipse" | "diamond" | "frame";
  text: string;
  x: number;
  y: number;
}
export interface AiLink {
  from: string;
  to: string;
  label?: string;
}
export interface AiBoard {
  nodes: AiNode[];
  links: AiLink[];
}

const NODE_TYPES = new Set(["sticky", "text", "rect", "ellipse", "diamond", "frame"]);
export const MIN_NOTES = 2;
const MAX_NODES = 200;

/** Turns the live board into the compact JSON that is sent to Claude. Pen strokes are left out. */
export function serializeBoard(items: Item[], scope?: Set<string>): AiBoard {
  const inScope = (i: Item) => !scope || scope.size === 0 || scope.has(i.id);
  const nodes: AiNode[] = items
    .filter((i) => NODE_TYPES.has(i.type) && inScope(i) && (i.text ?? "").trim())
    .slice(0, MAX_NODES)
    .map((i) => ({
      id: i.id,
      type: i.type as AiNode["type"],
      text: (i.text ?? "").trim().slice(0, 500),
      x: Math.round(i.x),
      y: Math.round(i.y),
    }));
  const ids = new Set(nodes.map((n) => n.id));
  const links: AiLink[] = items
    .filter((i) => i.type === "arrow" && i.from && i.to && ids.has(i.from) && ids.has(i.to))
    .map((i) => ({ from: i.from as string, to: i.to as string, ...(i.text ? { label: i.text.slice(0, 100) } : {}) }));
  return { nodes, links };
}

/** Words used on the board, most frequent first. Feeds inline autocomplete. */
export function vocabulary(items: Item[]): string[] {
  const counts = new Map<string, number>();
  for (const i of items) {
    for (const w of (i.text ?? "").match(/[A-Za-z][A-Za-z'-]{3,}/g) ?? []) {
      const key = w.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, 400);
}
