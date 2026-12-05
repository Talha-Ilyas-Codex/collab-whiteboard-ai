import type { Item, ItemType } from "./types";

export const STICKY_COLORS = ["#FFE680", "#FFC2D1", "#B8F0CF", "#BFE3FF", "#DCCBFF", "#FFD3A8"];
export const STROKE_COLORS = ["#1A2133", "#2F5BEA", "#E5484D", "#1F9D6B", "#E08A00", "#8A5CF5"];
export const FRAME_COLORS = ["#2F5BEA", "#E08A00", "#1F9D6B", "#8A5CF5", "#E5484D", "#0E9CB8"];

export const TEXT_TYPES = new Set<ItemType>(["sticky", "text", "rect", "ellipse", "diamond", "frame"]);
export const RESIZABLE = new Set<ItemType>(["sticky", "text", "rect", "ellipse", "diamond", "frame"]);

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  return Math.random().toString(36).slice(2, 12);
}

const SIZES: Record<ItemType, [number, number]> = {
  sticky: [180, 150],
  rect: [160, 100],
  ellipse: [160, 100],
  diamond: [180, 110],
  text: [220, 36],
  frame: [420, 320],
  arrow: [0, 0],
  pen: [0, 0],
};

export function makeItem(type: ItemType, x: number, y: number, extra: Partial<Item> = {}): Item {
  const [w, h] = SIZES[type];
  return { id: newId(), type, x, y, w, h, z: 0, ...extra };
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => {
    const fa = a.type === "frame" ? 0 : 1;
    const fb = b.type === "frame" ? 0 : 1;
    return fa - fb || a.z - b.z;
  });
}

/** Rough text height for a wrapped single-style text block. */
export function estimateTextHeight(text: string, width: number, fontSize: number): number {
  const perLine = Math.max(4, Math.floor(width / (fontSize * 0.55)));
  let lines = 0;
  for (const para of text.split("\n")) lines += Math.max(1, Math.ceil(para.length / perLine));
  return Math.max(36, Math.round(lines * fontSize * 1.35 + 10));
}
