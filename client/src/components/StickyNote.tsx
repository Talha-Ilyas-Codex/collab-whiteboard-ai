import {
  memo,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useBoardStore } from "../store/useBoardStore";
import { NOTE_COLORS, type Note } from "../types/board";

interface StickyNoteProps {
  note: Note;
  isSelected: boolean;
  isEditing: boolean;
  isInteractive: boolean;
  zoom: number;
}

interface DragOrigin {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startNoteX: number;
  startNoteY: number;
}

export const StickyNote = memo(function StickyNote({
  note,
  isSelected,
  isEditing,
  isInteractive,
  zoom,
}: StickyNoteProps) {
  const selectNote = useBoardStore((state) => state.selectNote);
  const setEditingNoteId = useBoardStore((state) => state.setEditingNoteId);
  const moveNote = useBoardStore((state) => state.moveNote);
  const updateNoteText = useBoardStore((state) => state.updateNoteText);
  const updateNoteColor = useBoardStore((state) => state.updateNoteColor);
  const deleteNote = useBoardStore((state) => state.deleteNote);

  const [draftText, setDraftText] = useState(note.text);
  const [isDragging, setIsDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dragOriginRef = useRef<DragOrigin | null>(null);
  const draftTextRef = useRef(note.text);
  const isCommittedRef = useRef(false);

  useEffect(() => {
    if (!isEditing) {
      return;
    }

    const initialText = useBoardStore.getState().notes[note.id]?.text ?? "";
    setDraftText(initialText);
    draftTextRef.current = initialText;
    isCommittedRef.current = false;

    const el = textareaRef.current;
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
  }, [isEditing, note.id]);

  const commitEdit = () => {
    if (isCommittedRef.current) return;
    isCommittedRef.current = true;

    const latestNote = useBoardStore.getState().notes[note.id];
    if (latestNote) {
      updateNoteText(note.id, draftTextRef.current);
    }
    if (useBoardStore.getState().editingNoteId === note.id) {
      setEditingNoteId(null);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!isInteractive || event.button !== 0) {
      return;
    }

    event.stopPropagation();

    if (isEditing) {
      return;
    }

    // If another note is currently being edited, blur its textarea first so it commits.
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLTextAreaElement) {
      activeEl.blur();
    }

    selectNote(note.id);

    event.currentTarget.setPointerCapture(event.pointerId);
    dragOriginRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startNoteX: note.x,
      startNoteY: note.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    const currentZoom = useBoardStore.getState().viewport.zoom;
    const dxWorld = (event.clientX - drag.startClientX) / currentZoom;
    const dyWorld = (event.clientY - drag.startClientY) / currentZoom;
    moveNote(note.id, drag.startNoteX + dxWorld, drag.startNoteY + dyWorld);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    dragOriginRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isInteractive) {
      return;
    }
    event.stopPropagation();
    setEditingNoteId(note.id);
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      commitEdit();
    }
  };

  const actionScale = 1 / zoom;
  const actionOffset = 10 / zoom;

  return (
    <div
      className={[
        "sticky-note",
        isSelected ? "sticky-note--selected" : "",
        isDragging ? "sticky-note--dragging" : "",
        !isInteractive ? "sticky-note--passthrough" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        left: `${note.x}px`,
        top: `${note.y}px`,
        width: `${note.width}px`,
        minHeight: `${note.height}px`,
        backgroundColor: note.color,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={handleDoubleClick}
      data-note-id={note.id}
    >
      {isSelected && isInteractive ? (
        <div
          className="sticky-note-actions"
          style={{
            bottom: `calc(100% + ${actionOffset}px)`,
            transform: `translateX(-50%) scale(${actionScale})`,
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <div className="sticky-note-colors" role="group" aria-label="Note color">
            {NOTE_COLORS.map((swatch) => (
              <button
                key={swatch.value}
                type="button"
                className={[
                  "sticky-color-swatch",
                  note.color === swatch.value ? "sticky-color-swatch--active" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ backgroundColor: swatch.value }}
                title={swatch.name}
                aria-label={`Color ${swatch.name}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => updateNoteColor(note.id, swatch.value)}
              />
            ))}
          </div>
          <div className="sticky-note-divider" />
          <button
            type="button"
            className="sticky-delete-btn"
            title="Delete note (Delete)"
            aria-label="Delete note"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => deleteNote(note.id)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
      ) : null}

      {isEditing ? (
        <textarea
          ref={textareaRef}
          className="sticky-note-textarea"
          value={draftText}
          placeholder="Type a note..."
          onChange={(event) => {
            const nextValue = event.target.value;
            setDraftText(nextValue);
            draftTextRef.current = nextValue;
            updateNoteText(note.id, nextValue);
          }}
          onBlur={commitEdit}
          onKeyDown={handleTextareaKeyDown}
          onPointerDown={(event) => event.stopPropagation()}
        />
      ) : (
        <div className="sticky-note-content">
          {note.text ? (
            note.text
          ) : (
            <span className="sticky-note-placeholder">Double-click to edit</span>
          )}
        </div>
      )}
    </div>
  );
});
