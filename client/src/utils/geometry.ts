import { getStroke } from "perfect-freehand";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  type Stroke,
  type StrokePoint,
  type Viewport,
} from "../types/board";

export interface Point2D {
  x: number;
  y: number;
}

const BASE_ERASER_TOLERANCE_PX = 10;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  viewport: Viewport
): Point2D {
  return {
    x: (screenX - viewport.x) / viewport.zoom,
    y: (screenY - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: Viewport
): Point2D {
  return {
    x: worldX * viewport.zoom + viewport.x,
    y: worldY * viewport.zoom + viewport.y,
  };
}

export function zoomViewportAtPoint(
  viewport: Viewport,
  screenX: number,
  screenY: number,
  nextZoomRaw: number
): Viewport {
  const nextZoom = clampZoom(nextZoomRaw);
  if (nextZoom === viewport.zoom) {
    return viewport;
  }

  const world = screenToWorld(screenX, screenY, viewport);
  return {
    x: screenX - world.x * nextZoom,
    y: screenY - world.y * nextZoom,
    zoom: nextZoom,
  };
}

function average(a: number, b: number): number {
  return (a + b) / 2;
}

export function getSvgPathFromStrokeOutline(points: number[][]): string {
  const len = points.length;
  if (len === 0) {
    return "";
  }
  const first = points[0];
  if (!first || first.length < 2) {
    return "";
  }
  const x0 = first[0] ?? 0;
  const y0 = first[1] ?? 0;

  if (len < 3) {
    return `M ${x0.toFixed(2)} ${y0.toFixed(2)} Z`;
  }

  const parts: string[] = [`M ${x0.toFixed(2)} ${y0.toFixed(2)} Q`];

  for (let i = 0; i < len - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    if (!p0 || !p1) continue;
    const ax = p0[0] ?? 0;
    const ay = p0[1] ?? 0;
    const bx = p1[0] ?? 0;
    const by = p1[1] ?? 0;
    const mx = average(ax, bx);
    const my = average(ay, by);
    parts.push(`${ax.toFixed(2)} ${ay.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`);
  }

  const last = points[len - 1];
  if (last) {
    const lx = last[0] ?? 0;
    const ly = last[1] ?? 0;
    parts.push(`${lx.toFixed(2)} ${ly.toFixed(2)} ${x0.toFixed(2)} ${y0.toFixed(2)}`);
  }
  parts.push("Z");

  return parts.join(" ");
}

export function buildStrokeSvgPath(points: StrokePoint[], size: number): string {
  if (points.length === 0) {
    return "";
  }

  const hasVaryingPressure = points.some(
    (point) => point[2] > 0 && Math.abs(point[2] - 0.5) > 0.02
  );

  const outline = getStroke(points, {
    size,
    thinning: 0.55,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: !hasVaryingPressure,
  });

  return getSvgPathFromStrokeOutline(outline);
}

function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function orientation(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): number {
  const val = (by - ay) * (cx - bx) - (bx - ax) * (cy - by);
  if (Math.abs(val) < 1e-9) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): boolean {
  return (
    bx <= Math.max(ax, cx) + 1e-9 &&
    bx >= Math.min(ax, cx) - 1e-9 &&
    by <= Math.max(ay, cy) + 1e-9 &&
    by >= Math.min(ay, cy) - 1e-9
  );
}

function segmentsIntersect(
  a1x: number,
  a1y: number,
  a2x: number,
  a2y: number,
  b1x: number,
  b1y: number,
  b2x: number,
  b2y: number
): boolean {
  const o1 = orientation(a1x, a1y, a2x, a2y, b1x, b1y);
  const o2 = orientation(a1x, a1y, a2x, a2y, b2x, b2y);
  const o3 = orientation(b1x, b1y, b2x, b2y, a1x, a1y);
  const o4 = orientation(b1x, b1y, b2x, b2y, a2x, a2y);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a1x, a1y, b1x, b1y, a2x, a2y)) return true;
  if (o2 === 0 && onSegment(a1x, a1y, b2x, b2y, a2x, a2y)) return true;
  if (o3 === 0 && onSegment(b1x, b1y, a1x, a1y, b2x, b2y)) return true;
  if (o4 === 0 && onSegment(b1x, b1y, a2x, a2y, b2x, b2y)) return true;

  return false;
}

function distanceSegmentToSegment(
  a1x: number,
  a1y: number,
  a2x: number,
  a2y: number,
  b1x: number,
  b1y: number,
  b2x: number,
  b2y: number
): number {
  if (segmentsIntersect(a1x, a1y, a2x, a2y, b1x, b1y, b2x, b2y)) {
    return 0;
  }

  return Math.min(
    distancePointToSegment(a1x, a1y, b1x, b1y, b2x, b2y),
    distancePointToSegment(a2x, a2y, b1x, b1y, b2x, b2y),
    distancePointToSegment(b1x, b1y, a1x, a1y, a2x, a2y),
    distancePointToSegment(b2x, b2y, a1x, a1y, a2x, a2y)
  );
}

export function doesEraserSegmentHitStroke(
  stroke: Stroke,
  fromWorld: Point2D,
  toWorld: Point2D,
  zoom: number
): boolean {
  const points = stroke.points;
  if (points.length === 0) {
    return false;
  }

  const tolerance = BASE_ERASER_TOLERANCE_PX / zoom + stroke.size * 0.5;

  const eraserMinX = Math.min(fromWorld.x, toWorld.x) - tolerance;
  const eraserMaxX = Math.max(fromWorld.x, toWorld.x) + tolerance;
  const eraserMinY = Math.min(fromWorld.y, toWorld.y) - tolerance;
  const eraserMaxY = Math.max(fromWorld.y, toWorld.y) + tolerance;

  const first = points[0];
  if (!first) return false;

  if (points.length === 1) {
    const dist = distancePointToSegment(
      first[0],
      first[1],
      fromWorld.x,
      fromWorld.y,
      toWorld.x,
      toWorld.y
    );
    return dist <= tolerance;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of points) {
    if (pt[0] < minX) minX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] > maxY) maxY = pt[1];
  }

  if (
    maxX < eraserMinX ||
    minX > eraserMaxX ||
    maxY < eraserMinY ||
    minY > eraserMaxY
  ) {
    return false;
  }

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    if (!p0 || !p1) continue;

    const segDist = distanceSegmentToSegment(
      fromWorld.x,
      fromWorld.y,
      toWorld.x,
      toWorld.y,
      p0[0],
      p0[1],
      p1[0],
      p1[1]
    );
    if (segDist <= tolerance) {
      return true;
    }
  }

  return false;
}
