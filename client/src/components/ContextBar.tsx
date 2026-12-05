import type { Item, Tool } from "../lib/types";
import { FRAME_COLORS, STICKY_COLORS, STROKE_COLORS } from "../lib/items";
import { Icon } from "./Icon";

interface Props {
  tool: Tool;
  selected: Item[];
  stickyColor: string;
  strokeColor: string;
  setStickyColor(c: string): void;
  setStrokeColor(c: string): void;
  onRecolor(c: string): void;
  onDuplicate(): void;
  onFront(): void;
  onBack(): void;
  onDelete(): void;
}

function Swatches({ colors, value, onPick, label }: { colors: string[]; value?: string; onPick(c: string): void; label: string }) {
  return (
    <div className="swatches" role="group" aria-label={label}>
      {colors.map((c) => (
        <button
          key={c}
          className={c === value ? "swatch swatch-on" : "swatch"}
          style={{ background: c }}
          onClick={() => onPick(c)}
          aria-label={`${label} ${c}`}
          aria-pressed={c === value}
        />
      ))}
    </div>
  );
}

export function ContextBar(p: Props) {
  const hasSel = p.tool === "select" && p.selected.length > 0;
  const creating = p.tool === "sticky" || p.tool === "pen" || p.tool === "rect" || p.tool === "ellipse" || p.tool === "arrow" || p.tool === "text";
  if (!hasSel && !creating) return null;

  if (!hasSel) {
    return (
      <div className="contextbar">
        {p.tool === "sticky" ? (
          <Swatches colors={STICKY_COLORS} value={p.stickyColor} onPick={p.setStickyColor} label="Note color" />
        ) : (
          <Swatches colors={STROKE_COLORS} value={p.strokeColor} onPick={p.setStrokeColor} label="Line color" />
        )}
      </div>
    );
  }

  const allFill = p.selected.every((i) => i.type === "sticky");
  const allFrames = p.selected.every((i) => i.type === "frame");
  const colors = allFill ? STICKY_COLORS : allFrames ? FRAME_COLORS : STROKE_COLORS;
  return (
    <div className="contextbar">
      <Swatches colors={colors} value={p.selected[0].color} onPick={p.onRecolor} label="Color" />
      <span className="toolbar-sep vertical" />
      <button className="tool" onClick={p.onDuplicate} title="Duplicate (Ctrl+D)" aria-label="Duplicate">
        <Icon name="copy" size={18} />
      </button>
      <button className="tool" onClick={p.onFront} title="Bring to front" aria-label="Bring to front">
        <Icon name="front" size={18} />
      </button>
      <button className="tool" onClick={p.onBack} title="Send to back" aria-label="Send to back">
        <Icon name="back" size={18} />
      </button>
      <button className="tool tool-danger" onClick={p.onDelete} title="Delete (Del)" aria-label="Delete">
        <Icon name="trash" size={18} />
      </button>
    </div>
  );
}
