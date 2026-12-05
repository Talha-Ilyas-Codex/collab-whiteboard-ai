import type { Tool } from "../lib/types";
import { Icon } from "./Icon";

export const TOOLS: { tool: Tool; label: string; key: string }[] = [
  { tool: "select", label: "Select", key: "V" },
  { tool: "hand", label: "Pan", key: "H" },
  { tool: "pen", label: "Pen", key: "P" },
  { tool: "eraser", label: "Eraser", key: "E" },
  { tool: "sticky", label: "Sticky note", key: "N" },
  { tool: "text", label: "Text", key: "T" },
  { tool: "rect", label: "Rectangle", key: "R" },
  { tool: "ellipse", label: "Ellipse", key: "O" },
  { tool: "arrow", label: "Arrow", key: "A" },
];

interface Props {
  tool: Tool;
  setTool(t: Tool): void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo(): void;
  onRedo(): void;
}

export function Toolbar({ tool, setTool, canUndo, canRedo, onUndo, onRedo }: Props) {
  return (
    <nav className="toolbar" aria-label="Drawing tools">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          className={t.tool === tool ? "tool tool-active" : "tool"}
          onClick={() => setTool(t.tool)}
          title={`${t.label} (${t.key})`}
          aria-label={t.label}
          aria-pressed={t.tool === tool}
        >
          <Icon name={t.tool} />
        </button>
      ))}
      <span className="toolbar-sep" />
      <button className="tool" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
        <Icon name="undo" />
      </button>
      <button className="tool" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
        <Icon name="redo" />
      </button>
    </nav>
  );
}
