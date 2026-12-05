import { useState, type ReactNode } from "react";
import { useBoardStore } from "../store/useBoardStore";
import { PEN_COLORS, PEN_SIZES, type Tool } from "../types/board";

interface ToolItem {
  id: Tool;
  label: string;
  shortcut: string;
  icon: ReactNode;
}

const TOOL_ITEMS: readonly ToolItem[] = [
  {
    id: "select",
    label: "Select",
    shortcut: "V",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4l7.07 17 2.51-7.39L21 11.07z" />
      </svg>
    ),
  },
  {
    id: "hand",
    label: "Hand (Pan)",
    shortcut: "H",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 11V6a2 2 0 0 0-4 0v4" />
        <path d="M14 10V4a2 2 0 0 0-4 0v6" />
        <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
        <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
      </svg>
    ),
  },
  {
    id: "pen",
    label: "Pen",
    shortcut: "P",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
        <path d="M2 2l7.586 7.586" />
      </svg>
    ),
  },
  {
    id: "sticky",
    label: "Sticky Note",
    shortcut: "N",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
        <path d="M15 3v6h6" />
      </svg>
    ),
  },
  {
    id: "eraser",
    label: "Eraser",
    shortcut: "E",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
        <path d="M22 21H7" />
        <path d="m5 11 9 9" />
      </svg>
    ),
  },
];

export function Toolbar() {
  const activeTool = useBoardStore((state) => state.activeTool);
  const penColor = useBoardStore((state) => state.penColor);
  const penSize = useBoardStore((state) => state.penSize);
  const setActiveTool = useBoardStore((state) => state.setActiveTool);
  const setPenColor = useBoardStore((state) => state.setPenColor);
  const setPenSize = useBoardStore((state) => state.setPenSize);
  const clearBoard = useBoardStore((state) => state.clearBoard);

  const [confirmingClear, setConfirmingClear] = useState(false);

  const handleConfirmClear = () => {
    clearBoard();
    setConfirmingClear(false);
  };

  return (
    <header
      className="toolbar"
      role="toolbar"
      aria-label="Whiteboard tools"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="toolbar-group">
        {TOOL_ITEMS.map((item) => {
          const isActive = activeTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={["tool-btn", isActive ? "tool-btn--active" : ""]
                .filter(Boolean)
                .join(" ")}
              title={`${item.label} (${item.shortcut})`}
              aria-label={`${item.label} (${item.shortcut})`}
              aria-pressed={isActive}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setConfirmingClear(false);
                setActiveTool(item.id);
              }}
            >
              {item.icon}
              <span className="tool-shortcut">{item.shortcut}</span>
            </button>
          );
        })}
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group" role="group" aria-label="Pen color">
        {PEN_COLORS.map((color) => {
          const isSelected = penColor === color;
          return (
            <button
              key={color}
              type="button"
              className={[
                "color-swatch",
                isSelected ? "color-swatch--active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{ backgroundColor: color }}
              title={`Pen color ${color}`}
              aria-label={`Pen color ${color}`}
              aria-pressed={isSelected}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setPenColor(color)}
            />
          );
        })}
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group" role="group" aria-label="Brush size">
        {PEN_SIZES.map((option) => {
          const isSelected = penSize === option.value;
          return (
            <button
              key={option.label}
              type="button"
              className={[
                "size-btn",
                isSelected ? "size-btn--active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              title={`Brush size ${option.label}`}
              aria-label={`Brush size ${option.label}`}
              aria-pressed={isSelected}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setPenSize(option.value)}
            >
              <span
                className="size-dot"
                style={{
                  width: `${Math.max(4, option.value)}px`,
                  height: `${Math.max(4, option.value)}px`,
                }}
              />
            </button>
          );
        })}
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        {confirmingClear ? (
          <div className="clear-confirm">
            <span className="clear-confirm-label">Clear all?</span>
            <button
              type="button"
              className="clear-confirm-yes"
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleConfirmClear}
            >
              Confirm
            </button>
            <button
              type="button"
              className="clear-confirm-no"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setConfirmingClear(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="clear-btn"
            title="Clear board"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setConfirmingClear(true)}
          >
            Clear board
          </button>
        )}
      </div>
    </header>
  );
}
