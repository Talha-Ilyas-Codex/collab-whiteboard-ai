import type { BoardApi } from "./board";
import type { ClusterResult, FlowResult, PlanResult } from "./ai";
import type { Item } from "./types";
import { FRAME_COLORS, STICKY_COLORS, makeItem } from "./items";
import { unionBox } from "./geometry";

const GAP = 24;
const PAD = 28;
const TITLE = 56;

/** Where new generated content goes: right of everything already on the board. */
function freeSpot(items: Item[]): { x: number; y: number } {
  const b = unionBox(items);
  return b ? { x: b.x + b.w + 160, y: b.y } : { x: 0, y: 0 };
}

/** Moves the existing sticky notes into labelled frames, one frame per cluster. */
export function applyCluster(board: BoardApi, result: ClusterResult, scope: Item[]): string[] {
  const byId = new Map(board.items.map((i) => [i.id, i]));
  const origin = unionBox(scope) ?? { x: 0, y: 0, w: 0, h: 0 };
  const created: string[] = [];
  board.transact(() => {
    const frames: Item[] = [];
    const patches: Record<string, Partial<Item>> = {};
    let cx = origin.x;
    let cy = origin.y;
    let rowH = 0;
    const maxRowW = 1500;
    result.clusters.forEach((c, ci) => {
      const notes = c.itemIds.map((id) => byId.get(id)).filter((n): n is Item => Boolean(n));
      if (!notes.length) return;
      const cols = Math.min(3, Math.ceil(Math.sqrt(notes.length)));
      const rows = Math.ceil(notes.length / cols);
      const cellW = Math.max(...notes.map((n) => n.w)) + GAP;
      const cellH = Math.max(...notes.map((n) => n.h)) + GAP;
      const fw = cols * cellW - GAP + PAD * 2;
      const fh = rows * cellH - GAP + PAD * 2 + TITLE;
      if (cx > origin.x && cx + fw - origin.x > maxRowW) {
        cx = origin.x;
        cy += rowH + 60;
        rowH = 0;
      }
      const frame = makeItem("frame", cx, cy, { w: fw, h: fh, text: c.title, color: FRAME_COLORS[ci % FRAME_COLORS.length] });
      frames.push(frame);
      notes.forEach((n, k) => {
        patches[n.id] = { x: cx + PAD + (k % cols) * cellW, y: cy + PAD + TITLE + Math.floor(k / cols) * cellH };
      });
      cx += fw + 60;
      rowH = Math.max(rowH, fh);
    });
    board.add(frames);
    board.patchMany(patches);
    created.push(...frames.map((f) => f.id), ...Object.keys(patches));
  });
  return created;
}

/** Builds a top-down flowchart of shapes and connected arrows. */
export function applyFlow(board: BoardApi, result: FlowResult): string[] {
  const spot = freeSpot(board.items);
  const W = 220;
  const H = 84;
  const colGap = 80;
  const rowGap = 110;

  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  result.edges.forEach((e) => {
    children.set(e.from, [...(children.get(e.from) ?? []), e.to]);
    hasParent.add(e.to);
  });
  const roots = result.nodes.filter((n) => !hasParent.has(n.id)).map((n) => n.id);
  const level = new Map<string, number>();
  const queue = (roots.length ? roots : [result.nodes[0].id]).map((id) => [id, 0] as [string, number]);
  while (queue.length) {
    const [id, d] = queue.shift() as [string, number];
    if (level.has(id)) continue;
    level.set(id, d);
    (children.get(id) ?? []).forEach((c) => !level.has(c) && queue.push([c, d + 1]));
  }
  result.nodes.forEach((n) => !level.has(n.id) && level.set(n.id, 0));

  const rows = new Map<number, string[]>();
  result.nodes.forEach((n) => rows.set(level.get(n.id) as number, [...(rows.get(level.get(n.id) as number) ?? []), n.id]));
  const widest = Math.max(...[...rows.values()].map((r) => r.length));
  const totalW = widest * W + (widest - 1) * colGap;

  const placed = new Map<string, Item>();
  const items: Item[] = [];
  rows.forEach((ids, depth) => {
    const rowW = ids.length * W + (ids.length - 1) * colGap;
    ids.forEach((id, k) => {
      const n = result.nodes.find((x) => x.id === id);
      if (!n) return;
      const x = spot.x + (totalW - rowW) / 2 + k * (W + colGap);
      const y = spot.y + depth * (H + rowGap);
      const type = n.kind === "decision" ? "diamond" : n.kind === "start" || n.kind === "end" ? "ellipse" : "rect";
      const color = n.kind === "decision" ? "#E08A00" : n.kind === "start" ? "#1F9D6B" : n.kind === "end" ? "#E5484D" : "#2F5BEA";
      const item = makeItem(type, x, y, { w: W, h: n.kind === "decision" ? H + 20 : H, text: n.label, color });
      placed.set(id, item);
      items.push(item);
    });
  });

  result.edges.forEach((e) => {
    const a = placed.get(e.from);
    const b = placed.get(e.to);
    if (!a || !b) return;
    const forward = b.y > a.y;
    const sx = a.x + a.w / 2;
    const sy = forward ? a.y + a.h : a.y + a.h / 2;
    const ex = forward ? b.x + b.w / 2 : b.x + b.w;
    const ey = forward ? b.y : b.y + b.h / 2;
    items.push(makeItem("arrow", sx, sy, { w: ex - sx, h: ey - sy, from: a.id, to: b.id, color: "#1A2133", text: e.label }));
  });

  board.transact(() => board.add(items));
  return items.map((i) => i.id);
}

/** Builds one frame per phase with a sticky note per task. */
export function applyPlan(board: BoardApi, result: PlanResult): string[] {
  const spot = freeSpot(board.items);
  const NW = 200;
  const NH = 110;
  const items: Item[] = [];
  let x = spot.x;
  result.phases.forEach((p, pi) => {
    const fw = NW + PAD * 2;
    const fh = TITLE + PAD * 2 + p.tasks.length * (NH + GAP) - GAP;
    items.push(makeItem("frame", x, spot.y, { w: fw, h: fh, text: p.title, color: FRAME_COLORS[pi % FRAME_COLORS.length] }));
    p.tasks.forEach((t, k) => {
      const meta = [t.owner, t.estimate].filter(Boolean).join(" · ");
      items.push(
        makeItem("sticky", x + PAD, spot.y + PAD + TITLE + k * (NH + GAP), {
          w: NW,
          h: NH,
          text: meta ? `${t.title}\n${meta}` : t.title,
          color: STICKY_COLORS[pi % STICKY_COLORS.length],
        })
      );
    });
    x += fw + 50;
  });
  board.transact(() => board.add(items));
  return items.map((i) => i.id);
}
