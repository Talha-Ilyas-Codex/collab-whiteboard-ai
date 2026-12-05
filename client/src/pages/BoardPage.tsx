import { useCallback, useEffect, useMemo, useState } from "react";
import { useBoard } from "../lib/board";
import type { Item, Tool } from "../lib/types";
import type { User } from "../lib/user";
import { STICKY_COLORS, STROKE_COLORS, newId } from "../lib/items";
import { exportJson, exportPng, exportSvg } from "../lib/export";
import { vocabulary } from "../lib/serialize";
import { roomHash } from "../lib/router";
import { TopBar } from "../components/TopBar";
import { Toolbar, TOOLS } from "../components/Toolbar";
import { ContextBar } from "../components/ContextBar";
import { Canvas } from "../components/Canvas";
import { AiPanel } from "../components/AiPanel";

interface Props {
  code: string;
  user: User;
  onLeave(): void;
}

export function BoardPage({ code, user, onLeave }: Props) {
  const board = useBoard(code, user);
  const [tool, setTool] = useState<Tool>("select");
  const [selection, setSelection] = useState<string[]>([]);
  const [stickyColor, setStickyColor] = useState(STICKY_COLORS[0]);
  const [strokeColor, setStrokeColor] = useState(STROKE_COLORS[0]);
  const [aiOpen, setAiOpen] = useState(() => window.innerWidth > 768);
  const [toast, setToast] = useState("");
  const [fitSignal, setFitSignal] = useState(0);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2400);
  }, []);

  const selected = useMemo(() => board.items.filter((i) => selection.includes(i.id)), [board.items, selection]);
  const vocab = useMemo(() => vocabulary(board.items), [board.items]);

  // Drop selection entries that no longer exist (deleted here or by someone else).
  useEffect(() => {
    const live = new Set(board.items.map((i) => i.id));
    setSelection((s) => (s.every((id) => live.has(id)) ? s : s.filter((id) => live.has(id))));
  }, [board.items]);

  const duplicate = useCallback(() => {
    if (!selected.length) return;
    const copies: Item[] = selected.map((i) => ({ ...i, id: newId(), x: i.x + 24, y: i.y + 24, from: undefined, to: undefined }));
    board.add(copies);
    setSelection(copies.map((c) => c.id));
  }, [selected, board]);

  const remove = useCallback(() => {
    if (!selection.length) return;
    board.remove(selection);
    setSelection([]);
  }, [selection, board]);

  const recolor = (c: string) => board.patchMany(Object.fromEntries(selection.map((id) => [id, { color: c }])));

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}${roomHash(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied. Anyone with it can join this board.");
    } catch {
      window.prompt("Copy this link to share the board", url);
    }
  };

  const doExport = async (kind: "png" | "svg" | "json") => {
    if (!board.items.length) return showToast("The board is empty. Add something to export.");
    try {
      if (kind === "png") await exportPng(board.items, board.name);
      else if (kind === "svg") exportSvg(board.items, board.name);
      else exportJson(board.items, board.name);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  // Keyboard shortcuts. Ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName ?? "";
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      if (mod && k === "z") {
        e.preventDefault();
        return e.shiftKey ? board.redo() : board.undo();
      }
      if (mod && k === "y") {
        e.preventDefault();
        return board.redo();
      }
      if (mod && k === "a") {
        e.preventDefault();
        return setSelection(board.items.map((i) => i.id));
      }
      if (mod && k === "d") {
        e.preventDefault();
        return duplicate();
      }
      if (mod) return;

      if (k === "delete" || k === "backspace") {
        e.preventDefault();
        return remove();
      }
      if (k === "escape") {
        setSelection([]);
        return setTool("select");
      }
      if (k.startsWith("arrow") && selected.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = k === "arrowleft" ? -step : k === "arrowright" ? step : 0;
        const dy = k === "arrowup" ? -step : k === "arrowdown" ? step : 0;
        return board.patchMany(Object.fromEntries(selected.map((i) => [i.id, { x: i.x + dx, y: i.y + dy }])));
      }
      const t = TOOLS.find((x) => x.key.toLowerCase() === k);
      if (t) setTool(t.tool);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [board, selected, duplicate, remove]);

  return (
    <div className="app-shell">
      <TopBar
        code={code}
        name={board.name}
        setName={board.setName}
        user={user}
        peers={board.peers}
        status={board.status}
        aiOpen={aiOpen}
        onToggleAi={() => setAiOpen((v) => !v)}
        onShare={share}
        onExport={doExport}
        onLeave={onLeave}
      />
      <div className={aiOpen ? "workspace" : "workspace workspace-wide"}>
        <Toolbar tool={tool} setTool={setTool} canUndo={board.canUndo} canRedo={board.canRedo} onUndo={board.undo} onRedo={board.redo} />
        <div className="canvas-area">
          <Canvas
            board={board}
            tool={tool}
            setTool={setTool}
            selection={selection}
            setSelection={setSelection}
            stickyColor={stickyColor}
            strokeColor={strokeColor}
            vocab={vocab}
            fitSignal={fitSignal}
          />
          <ContextBar
            tool={tool}
            selected={selected}
            stickyColor={stickyColor}
            strokeColor={strokeColor}
            setStickyColor={setStickyColor}
            setStrokeColor={setStrokeColor}
            onRecolor={recolor}
            onDuplicate={duplicate}
            onFront={() => board.bringToFront(selection)}
            onBack={() => board.sendToBack(selection)}
            onDelete={remove}
          />
        </div>
        {aiOpen && (
          <AiPanel
            board={board}
            selection={selection}
            onApplied={(ids) => {
              setSelection(ids);
              setFitSignal((n) => n + 1);
            }}
          />
        )}
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
