import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BoardApi } from "../lib/board";
import type { Item, Point, Tool, View } from "../lib/types";
import { RESIZABLE, TEXT_TYPES, estimateTextHeight, makeItem, sortItems } from "../lib/items";
import { arrowHead, boxOf, connectTarget, hitTest, intersects, penPath, rectFromPoints, unionBox, type Box } from "../lib/geometry";
import { suggestCompletion } from "../lib/ai";
import { Icon } from "./Icon";
import { TextEditor } from "./TextEditor";

type Handle = "nw" | "ne" | "sw" | "se";

type Gesture =
  | { kind: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { kind: "move"; start: Point; origins: Record<string, Item>; arrows: Record<string, Item> }
  | { kind: "resize"; handle: Handle; orig: Item }
  | { kind: "arrowEnd"; which: "start" | "end"; orig: Item }
  | { kind: "marquee"; start: Point; base: string[] }
  | { kind: "pen"; points: number[] }
  | { kind: "eraser" }
  | { kind: "shape"; start: Point }
  | { kind: "arrow"; start: Point };

interface Props {
  board: BoardApi;
  tool: Tool;
  setTool(t: Tool): void;
  selection: string[];
  setSelection(ids: string[]): void;
  stickyColor: string;
  strokeColor: string;
  vocab: string[];
  fitSignal: number;
}

const MIN = 30;
const HANDLE_PX = 9;

export function Canvas({ board, tool, setTool, selection, setSelection, stickyColor, strokeColor, vocab, fitSignal }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 240, y: 160, scale: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const itemsRef = useRef(board.items);
  itemsRef.current = board.items;

  const gesture = useRef<Gesture | null>(null);
  const [draft, setDraft] = useState<{ kind: "pen" | "shape" | "arrow" | "marquee"; points?: number[]; a?: Point; b?: Point } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const spaceDown = useRef(false);
  const cursorRaf = useRef(0);
  const fitted = useRef(false);

  const items = board.items;
  const selected = useMemo(() => items.filter((i) => selection.includes(i.id)), [items, selection]);
  const editing = editingId ? items.find((i) => i.id === editingId) : undefined;

  const toWorld = useCallback((e: { clientX: number; clientY: number }): Point => {
    const r = wrapRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (e.clientX - r.left - v.x) / v.scale, y: (e.clientY - r.top - v.y) / v.scale };
  }, []);

  /* ---------- view: zoom, pan, fit ---------- */

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const r = wrapRef.current!.getBoundingClientRect();
    const px = cx ?? r.width / 2;
    const py = cy ?? r.height / 2;
    setView((v) => {
      const scale = Math.min(3, Math.max(0.1, v.scale * factor));
      const k = scale / v.scale;
      return { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    });
  }, []);

  const fit = useCallback(() => {
    const r = wrapRef.current!.getBoundingClientRect();
    const b = unionBox(itemsRef.current);
    if (!b) return setView({ x: r.width / 2 - 100, y: r.height / 2 - 80, scale: 1 });
    const scale = Math.min(1.4, Math.max(0.1, Math.min(r.width / (b.w + 200), r.height / (b.h + 200))));
    setView({ scale, x: r.width / 2 - (b.x + b.w / 2) * scale, y: r.height / 2 - (b.y + b.h / 2) * scale });
  }, []);

  useEffect(() => {
    if (board.synced && !fitted.current) {
      fitted.current = true;
      fit();
    }
  }, [board.synced, fit]);

  useEffect(() => {
    if (fitSignal > 0) fit();
  }, [fitSignal, fit]);

  useEffect(() => {
    const el = wrapRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  useEffect(() => {
    const typing = () => /^(INPUT|TEXTAREA)$/.test((document.activeElement as HTMLElement | null)?.tagName ?? "");
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !typing()) {
        spaceDown.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") spaceDown.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  /* ---------- helpers ---------- */

  const handleAt = (p: Point): Handle | null => {
    if (selected.length !== 1 || !RESIZABLE.has(selected[0].type)) return null;
    const s = selected[0];
    const tol = (HANDLE_PX + 3) / viewRef.current.scale;
    const corners: [Handle, number, number][] = [
      ["nw", s.x, s.y],
      ["ne", s.x + s.w, s.y],
      ["sw", s.x, s.y + s.h],
      ["se", s.x + s.w, s.y + s.h],
    ];
    for (const [h, cx, cy] of corners) if (Math.abs(p.x - cx) <= tol && Math.abs(p.y - cy) <= tol) return h;
    return null;
  };

  const arrowEndAt = (p: Point): "start" | "end" | null => {
    if (selected.length !== 1 || selected[0].type !== "arrow") return null;
    const a = selected[0];
    const tol = (HANDLE_PX + 4) / viewRef.current.scale;
    if (Math.hypot(p.x - a.x, p.y - a.y) <= tol) return "start";
    if (Math.hypot(p.x - (a.x + a.w), p.y - (a.y + a.h)) <= tol) return "end";
    return null;
  };

  const beginEdit = (id: string) => {
    setEditingId(id);
    setSelection([id]);
  };

  const finishEdit = (text: string) => {
    const it = itemsRef.current.find((i) => i.id === editingId);
    setEditingId(null);
    if (!it) return;
    if (it.type === "text" && !text.trim()) return board.remove([it.id]);
    const patch: Partial<Item> = { text };
    if (it.type === "text") patch.h = estimateTextHeight(text, it.w, 20);
    board.patch(it.id, patch);
  };

  /* ---------- pointer handling ---------- */

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (editingId) return;
    if (e.button === 2) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toWorld(e);
    const v = viewRef.current;

    if (e.button === 1 || tool === "hand" || spaceDown.current) {
      gesture.current = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y };
      return;
    }

    board.stopCapturing();

    if (tool === "select") {
      const h = handleAt(p);
      if (h) {
        gesture.current = { kind: "resize", handle: h, orig: { ...selected[0] } };
        return;
      }
      const end = arrowEndAt(p);
      if (end) {
        gesture.current = { kind: "arrowEnd", which: end, orig: { ...selected[0] } };
        return;
      }
      const hit = hitTest(itemsRef.current, p, v.scale);
      if (hit) {
        let ids = selection;
        if (e.shiftKey) {
          ids = selection.includes(hit.id) ? selection.filter((s) => s !== hit.id) : [...selection, hit.id];
          setSelection(ids);
        } else if (!selection.includes(hit.id)) {
          ids = [hit.id];
          setSelection(ids);
        }
        // Moving a frame carries the notes that sit inside it.
        const moving = new Set(ids);
        for (const id of ids) {
          const f = itemsRef.current.find((i) => i.id === id);
          if (f?.type === "frame") {
            for (const i of itemsRef.current) {
              if (i.type !== "frame" && i.type !== "arrow" && i.x + i.w / 2 >= f.x && i.x + i.w / 2 <= f.x + f.w && i.y + i.h / 2 >= f.y && i.y + i.h / 2 <= f.y + f.h) moving.add(i.id);
            }
          }
        }
        const origins: Record<string, Item> = {};
        const arrows: Record<string, Item> = {};
        for (const i of itemsRef.current) {
          if (moving.has(i.id)) origins[i.id] = i;
          else if (i.type === "arrow" && ((i.from && moving.has(i.from)) || (i.to && moving.has(i.to)))) arrows[i.id] = i;
        }
        gesture.current = { kind: "move", start: p, origins, arrows };
      } else {
        if (!e.shiftKey) setSelection([]);
        gesture.current = { kind: "marquee", start: p, base: e.shiftKey ? selection : [] };
        setDraft({ kind: "marquee", a: p, b: p });
      }
      return;
    }

    if (tool === "pen") {
      gesture.current = { kind: "pen", points: [p.x, p.y] };
      setDraft({ kind: "pen", points: [p.x, p.y] });
    } else if (tool === "eraser") {
      gesture.current = { kind: "eraser" };
      const hit = hitTest(board.items, p, viewRef.current.scale);
      if (hit) board.remove([hit.id]);
    } else if (tool === "rect" || tool === "ellipse") {
      gesture.current = { kind: "shape", start: p };
      setDraft({ kind: "shape", a: p, b: p });
    } else if (tool === "arrow") {
      gesture.current = { kind: "arrow", start: p };
      setDraft({ kind: "arrow", a: p, b: p });
    } else if (tool === "sticky") {
      const s = makeItem("sticky", p.x - 90, p.y - 75, { color: stickyColor, text: "" });
      board.add(s);
      setTool("select");
      beginEdit(s.id);
    } else if (tool === "text") {
      const t = makeItem("text", p.x, p.y - 16, { color: strokeColor, text: "" });
      board.add(t);
      setTool("select");
      beginEdit(t.id);
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toWorld(e);
    if (!cursorRaf.current) {
      cursorRaf.current = requestAnimationFrame(() => {
        cursorRaf.current = 0;
        board.setCursor(p);
      });
    }
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "eraser") {
      const hit = hitTest(board.items, p, viewRef.current.scale);
      if (hit) board.remove([hit.id]);
      return;
    }

    switch (g.kind) {
      case "pan":
        setView((v) => ({ ...v, x: g.vx + (e.clientX - g.sx), y: g.vy + (e.clientY - g.sy) }));
        break;
      case "move": {
        const dx = p.x - g.start.x;
        const dy = p.y - g.start.y;
        const patches: Record<string, Partial<Item>> = {};
        for (const [id, o] of Object.entries(g.origins)) patches[id] = { x: o.x + dx, y: o.y + dy };
        for (const [id, a] of Object.entries(g.arrows)) {
          const sx = a.x + (a.from && g.origins[a.from] ? dx : 0);
          const sy = a.y + (a.from && g.origins[a.from] ? dy : 0);
          const ex = a.x + a.w + (a.to && g.origins[a.to] ? dx : 0);
          const ey = a.y + a.h + (a.to && g.origins[a.to] ? dy : 0);
          patches[id] = { x: sx, y: sy, w: ex - sx, h: ey - sy };
        }
        board.patchMany(patches);
        break;
      }
      case "resize": {
        const o = g.orig;
        let x1 = o.x,
          y1 = o.y,
          x2 = o.x + o.w,
          y2 = o.y + o.h;
        if (g.handle.includes("w")) x1 = Math.min(p.x, x2 - MIN);
        else x2 = Math.max(p.x, x1 + MIN);
        if (g.handle.includes("n")) y1 = Math.min(p.y, y2 - MIN);
        else y2 = Math.max(p.y, y1 + MIN);
        board.patch(o.id, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
        break;
      }
      case "arrowEnd": {
        const o = g.orig;
        if (g.which === "start") board.patch(o.id, { x: p.x, y: p.y, w: o.x + o.w - p.x, h: o.y + o.h - p.y });
        else board.patch(o.id, { w: p.x - o.x, h: p.y - o.y });
        break;
      }
      case "marquee": {
        const box = rectFromPoints(g.start, p);
        setDraft({ kind: "marquee", a: g.start, b: p });
        const ids = itemsRef.current.filter((i) => i.type !== "frame" && intersects(box, boxOf(i))).map((i) => i.id);
        setSelection([...new Set([...g.base, ...ids])]);
        break;
      }
      case "pen": {
        const n = g.points.length;
        if (Math.hypot(p.x - g.points[n - 2], p.y - g.points[n - 1]) >= 2 / viewRef.current.scale) {
          g.points.push(p.x, p.y);
          setDraft({ kind: "pen", points: [...g.points] });
        }
        break;
      }
      case "shape":
        setDraft({ kind: "shape", a: g.start, b: p });
        break;
      case "arrow":
        setDraft({ kind: "arrow", a: g.start, b: p });
        break;
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    gesture.current = null;
    setDraft(null);
    if (!g) return;
    const p = toWorld(e);

    if (g.kind === "pen") {
      const pts = g.points;
      let x1 = Infinity,
        y1 = Infinity,
        x2 = -Infinity,
        y2 = -Infinity;
      for (let k = 0; k < pts.length; k += 2) {
        x1 = Math.min(x1, pts[k]);
        x2 = Math.max(x2, pts[k]);
        y1 = Math.min(y1, pts[k + 1]);
        y2 = Math.max(y2, pts[k + 1]);
      }
      const rel = pts.map((v, k) => v - (k % 2 === 0 ? x1 : y1));
      board.add(makeItem("pen", x1, y1, { w: x2 - x1, h: y2 - y1, points: rel, color: strokeColor }));
    } else if (g.kind === "shape" && (tool === "rect" || tool === "ellipse")) {
      const box = rectFromPoints(g.start, p);
      const tiny = box.w < 8 && box.h < 8;
      const base = makeItem(tool, tiny ? g.start.x - 80 : box.x, tiny ? g.start.y - 50 : box.y, { color: strokeColor, text: "" });
      const item = tiny ? base : { ...base, w: Math.max(MIN, box.w), h: Math.max(MIN, box.h) };
      board.add(item);
      setSelection([item.id]);
      setTool("select");
    } else if (g.kind === "arrow") {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 12) {
        const arrow = makeItem("arrow", g.start.x, g.start.y, {
          w: p.x - g.start.x,
          h: p.y - g.start.y,
          color: strokeColor,
          from: connectTarget(itemsRef.current, g.start),
          to: connectTarget(itemsRef.current, p),
        });
        board.add(arrow);
      }
    } else if (g.kind === "arrowEnd") {
      const cur = itemsRef.current.find((i) => i.id === g.orig.id);
      if (cur) {
        const target = connectTarget(itemsRef.current, p, cur.id);
        board.patch(cur.id, g.which === "start" ? { from: target } : { to: target });
      }
    }
  };

  const onDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (tool !== "select" || editingId) return;
    const p = toWorld(e);
    const hit = hitTest(itemsRef.current, p, viewRef.current.scale);
    if (hit && TEXT_TYPES.has(hit.type)) return beginEdit(hit.id);
    if (!hit) {
      const s = makeItem("sticky", p.x - 90, p.y - 75, { color: stickyColor, text: "" });
      board.add(s);
      beginEdit(s.id);
    }
  };

  // Share my selection with other people on the board.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);

  /* ---------- rendering ---------- */

  const ordered = useMemo(() => sortItems(items), [items]);
  const s = view.scale;
  const draftBox: Box | null = draft?.a && draft.b ? rectFromPoints(draft.a, draft.b) : null;
  const neighbors = () => items.map((i) => i.text ?? "").filter(Boolean).slice(0, 10);
  const cursorClass = tool === "hand" || spaceDown.current ? "grab" : tool === "select" ? "" : "cross";

  return (
    <div
      ref={wrapRef}
      className={`canvas ${cursorClass}`}
      style={{ backgroundSize: `${24 * s}px ${24 * s}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
    >
      <svg
        className="canvas-svg"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => board.setCursor(null)}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <defs>
          <filter id="note-shadow" x="-10%" y="-10%" width="125%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#1A2133" floodOpacity="0.16" />
          </filter>
        </defs>
        <g transform={`translate(${view.x} ${view.y}) scale(${s})`}>
          {ordered.map((i) => (
            <ItemView key={i.id} item={i} hidden={i.id === editingId} />
          ))}

          {board.peers.flatMap((peer) =>
            peer.selection.map((id) => {
              const it = items.find((x) => x.id === id);
              if (!it) return null;
              const b = boxOf(it);
              return <rect key={`${peer.clientId}-${id}`} x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} rx={8} fill="none" stroke={peer.color} strokeWidth={2 / s} />;
            })
          )}

          {selected.length > 0 && !editingId && <SelectionUi selected={selected} scale={s} />}

          {draft?.kind === "pen" && draft.points && <path d={penPath({ points: draft.points, x: 0, y: 0 } as Item)} fill="none" stroke={strokeColor} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
          {draft?.kind === "shape" && draftBox && (tool === "ellipse" ? (
            <ellipse cx={draftBox.x + draftBox.w / 2} cy={draftBox.y + draftBox.h / 2} rx={draftBox.w / 2} ry={draftBox.h / 2} fill="#fff" fillOpacity={0.6} stroke={strokeColor} strokeWidth={2.5} strokeDasharray="6 4" />
          ) : (
            <rect x={draftBox.x} y={draftBox.y} width={draftBox.w} height={draftBox.h} rx={10} fill="#fff" fillOpacity={0.6} stroke={strokeColor} strokeWidth={2.5} strokeDasharray="6 4" />
          ))}
          {draft?.kind === "arrow" && draft.a && draft.b && (
            <g stroke={strokeColor} fill={strokeColor}>
              <line x1={draft.a.x} y1={draft.a.y} x2={draft.b.x} y2={draft.b.y} strokeWidth={2.5} strokeDasharray="6 4" />
              <polygon points={arrowHead(draft.a.x, draft.a.y, draft.b.x, draft.b.y)} stroke="none" />
            </g>
          )}
          {draft?.kind === "marquee" && draftBox && (
            <rect x={draftBox.x} y={draftBox.y} width={draftBox.w} height={draftBox.h} fill="var(--accent)" fillOpacity={0.08} stroke="var(--accent)" strokeWidth={1 / s} />
          )}
        </g>
      </svg>

      {board.peers.map(
        (peer) =>
          peer.cursor && (
            <div key={peer.clientId} className="peer-cursor" style={{ transform: `translate(${peer.cursor.x * s + view.x}px, ${peer.cursor.y * s + view.y}px)` }}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 3l14 7-6 2-2 6z" fill={peer.color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              <span style={{ background: peer.color }}>{peer.name}</span>
            </div>
          )
      )}

      {editing && <TextEditor key={editing.id} item={editing} view={view} vocab={vocab} suggest={(t, sig) => suggestCompletion(t, neighbors(), sig)} onCommit={finishEdit} />}

      {items.length === 0 && board.synced && (
        <div className="empty">
          <h2>This board is empty</h2>
          <p>Double-click anywhere to add a sticky note, or pick a tool on the left. Everyone in room works on the same canvas.</p>
        </div>
      )}

      <div className="zoom" role="group" aria-label="Zoom">
        <button className="tool" onClick={() => zoomAt(1 / 1.2)} aria-label="Zoom out" title="Zoom out">
          <Icon name="minus" size={18} />
        </button>
        <button className="zoom-value" onClick={() => setView((v) => ({ ...v, scale: 1 }))} title="Reset to 100%">
          {Math.round(s * 100)}%
        </button>
        <button className="tool" onClick={() => zoomAt(1.2)} aria-label="Zoom in" title="Zoom in">
          <Icon name="plus" size={18} />
        </button>
        <button className="tool" onClick={fit} aria-label="Fit to content" title="Fit to content">
          <Icon name="fit" size={18} />
        </button>
      </div>
    </div>
  );
}

/* ---------- item rendering ---------- */

function ItemView({ item: i, hidden }: { item: Item; hidden: boolean }) {
  const c = i.color ?? "#1A2133";
  const text = hidden ? "" : i.text ?? "";
  switch (i.type) {
    case "sticky":
      return (
        <g transform={`translate(${i.x} ${i.y})`}>
          <rect width={i.w} height={i.h} rx={6} fill={c} filter="url(#note-shadow)" />
          <foreignObject width={i.w} height={i.h}>
            <div className="note-text">{text}</div>
          </foreignObject>
        </g>
      );
    case "frame":
      return (
        <g transform={`translate(${i.x} ${i.y})`}>
          <rect width={i.w} height={i.h} rx={14} fill={c} fillOpacity={0.07} stroke={c} strokeOpacity={0.5} strokeWidth={2} />
          <foreignObject width={i.w} height={52}>
            <div className="frame-title" style={{ color: c }}>{text}</div>
          </foreignObject>
        </g>
      );
    case "rect":
    case "ellipse":
    case "diamond":
      return (
        <g transform={`translate(${i.x} ${i.y})`}>
          {i.type === "rect" && <rect width={i.w} height={i.h} rx={10} fill="#fff" stroke={c} strokeWidth={2.5} />}
          {i.type === "ellipse" && <ellipse cx={i.w / 2} cy={i.h / 2} rx={i.w / 2} ry={i.h / 2} fill="#fff" stroke={c} strokeWidth={2.5} />}
          {i.type === "diamond" && <polygon points={`${i.w / 2},0 ${i.w},${i.h / 2} ${i.w / 2},${i.h} 0,${i.h / 2}`} fill="#fff" stroke={c} strokeWidth={2.5} strokeLinejoin="round" />}
          <foreignObject width={i.w} height={i.h}>
            <div className="shape-text">{text}</div>
          </foreignObject>
        </g>
      );
    case "text":
      return (
        <g transform={`translate(${i.x} ${i.y})`}>
          <foreignObject width={i.w} height={Math.max(i.h, 36)}>
            <div className="free-text" style={{ color: c }}>{text}</div>
          </foreignObject>
        </g>
      );
    case "pen":
      return <path d={penPath(i)} transform={`translate(${i.x} ${i.y})`} fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />;
    case "arrow": {
      const x2 = i.x + i.w;
      const y2 = i.y + i.h;
      return (
        <g>
          <line x1={i.x} y1={i.y} x2={x2} y2={y2} stroke={c} strokeWidth={2.5} strokeLinecap="round" />
          <polygon points={arrowHead(i.x, i.y, x2, y2)} fill={c} />
          {i.text && (
            <foreignObject x={(i.x + x2) / 2 - 50} y={(i.y + y2) / 2 - 12} width={100} height={24}>
              <div className="arrow-label">{i.text}</div>
            </foreignObject>
          )}
        </g>
      );
    }
    default:
      return null;
  }
}

function SelectionUi({ selected, scale }: { selected: Item[]; scale: number }) {
  const b = unionBox(selected);
  if (!b) return null;
  const pad = 4 / scale;
  const one = selected.length === 1 ? selected[0] : null;
  const hs = HANDLE_PX / scale;
  return (
    <g pointerEvents="none">
      <rect x={b.x - pad} y={b.y - pad} width={b.w + pad * 2} height={b.h + pad * 2} rx={6 / scale} fill="none" stroke="var(--accent)" strokeWidth={1.5 / scale} strokeDasharray={selected.length > 1 ? `${5 / scale} ${4 / scale}` : undefined} />
      {one && RESIZABLE.has(one.type) &&
        [
          [one.x, one.y],
          [one.x + one.w, one.y],
          [one.x, one.y + one.h],
          [one.x + one.w, one.y + one.h],
        ].map(([hx, hy], k) => <rect key={k} x={hx - hs / 2} y={hy - hs / 2} width={hs} height={hs} rx={2 / scale} fill="#fff" stroke="var(--accent)" strokeWidth={1.5 / scale} />)}
      {one?.type === "arrow" &&
        [
          [one.x, one.y],
          [one.x + one.w, one.y + one.h],
        ].map(([hx, hy], k) => <circle key={k} cx={hx} cy={hy} r={hs / 1.6} fill="#fff" stroke="var(--accent)" strokeWidth={1.5 / scale} />)}
    </g>
  );
}
