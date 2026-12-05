import type { Item, Point } from "./types";
import { sortItems } from "./items";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function boxOf(i: Item): Box {
  if (i.type === "arrow") {
    return { x: Math.min(i.x, i.x + i.w), y: Math.min(i.y, i.y + i.h), w: Math.abs(i.w), h: Math.abs(i.h) };
  }
  return { x: i.x, y: i.y, w: i.w, h: i.h };
}

export function unionBox(items: Item[]): Box | null {
  if (!items.length) return null;
  let x1 = Infinity,
    y1 = Infinity,
    x2 = -Infinity,
    y2 = -Infinity;
  for (const i of items) {
    const b = boxOf(i);
    x1 = Math.min(x1, b.x);
    y1 = Math.min(y1, b.y);
    x2 = Math.max(x2, b.x + b.w);
    y2 = Math.max(y2, b.y + b.h);
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function intersects(a: Box, b: Box): boolean {
  return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
}

export function rectFromPoints(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function hits(i: Item, p: Point, tol: number): boolean {
  switch (i.type) {
    case "arrow":
      return distToSegment(p, { x: i.x, y: i.y }, { x: i.x + i.w, y: i.y + i.h }) <= tol;
    case "pen": {
      const pts = i.points ?? [];
      for (let k = 0; k + 3 < pts.length; k += 2) {
        if (distToSegment(p, { x: i.x + pts[k], y: i.y + pts[k + 1] }, { x: i.x + pts[k + 2], y: i.y + pts[k + 3] }) <= tol) return true;
      }
      return pts.length === 2 && Math.hypot(p.x - (i.x + pts[0]), p.y - (i.y + pts[1])) <= tol;
    }
    case "ellipse": {
      const rx = i.w / 2 + tol;
      const ry = i.h / 2 + tol;
      const dx = (p.x - (i.x + i.w / 2)) / rx;
      const dy = (p.y - (i.y + i.h / 2)) / ry;
      return dx * dx + dy * dy <= 1;
    }
    case "diamond": {
      const dx = Math.abs(p.x - (i.x + i.w / 2)) / (i.w / 2 + tol);
      const dy = Math.abs(p.y - (i.y + i.h / 2)) / (i.h / 2 + tol);
      return dx + dy <= 1;
    }
    case "frame": {
      const inside = p.x >= i.x && p.x <= i.x + i.w && p.y >= i.y && p.y <= i.y + i.h;
      if (!inside) return false;
      const nearEdge = p.x - i.x < tol * 1.5 || i.x + i.w - p.x < tol * 1.5 || i.y + i.h - p.y < tol * 1.5;
      return p.y - i.y <= 44 || nearEdge;
    }
    default:
      return p.x >= i.x - tol && p.x <= i.x + i.w + tol && p.y >= i.y - tol && p.y <= i.y + i.h + tol;
  }
}

/** Topmost item under a world-space point. */
export function hitTest(items: Item[], p: Point, scale: number): Item | undefined {
  const tol = 6 / scale;
  const ordered = sortItems(items);
  for (let k = ordered.length - 1; k >= 0; k--) {
    if (hits(ordered[k], p, tol)) return ordered[k];
  }
  return undefined;
}

/** Which connectable shape (not pen/arrow/frame) is under the point. */
export function connectTarget(items: Item[], p: Point, exclude?: string): string | undefined {
  const pool = items.filter((i) => i.id !== exclude && i.type !== "arrow" && i.type !== "pen" && i.type !== "frame");
  return hitTest(pool, p, 1)?.id;
}

export function arrowHead(x1: number, y1: number, x2: number, y2: number, size = 14): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p1 = `${x2 - size * Math.cos(a - 0.45)},${y2 - size * Math.sin(a - 0.45)}`;
  const p2 = `${x2 - size * Math.cos(a + 0.45)},${y2 - size * Math.sin(a + 0.45)}`;
  return `${x2},${y2} ${p1} ${p2}`;
}

export function penPath(i: Item): string {
  const pts = i.points ?? [];
  if (pts.length < 2) return "";
  let d = `M ${pts[0]} ${pts[1]}`;
  if (pts.length === 2) d += ` l 0.01 0.01`;
  for (let k = 2; k + 1 < pts.length; k += 2) d += ` L ${pts[k]} ${pts[k + 1]}`;
  return d;
}
