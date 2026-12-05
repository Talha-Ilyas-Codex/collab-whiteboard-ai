import { useMemo, useRef, useState, type PointerEvent } from "react";
import { useKeyboardShortcuts, useViewportWheel } from "../hooks/useViewport";
import { useBoardStore } from "../store/useBoardStore";
import {
  doesEraserSegmentHitStroke,
  screenToWorld,
  type Point2D,
} from "../utils/geometry";
import { StickyNote } from "./StickyNote";
import { StrokeLayer } from "./StrokeLayer";

type CanvasInteraction =
  | { mode: "idle" }
  | { mode: "pan"; pointerId: number; lastClientX: number; lastClientY: number }
  | { mode: "draw"; pointerId: number }
  | { mode: "erase"; pointerId: number; lastWorld: Point2D };

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<CanvasInteraction>({ mode: "idle" });
  const [isPanning, setIsPanning] = useState(false);

  useViewportWheel(containerRef);
  const { isSpacePressed } = useKeyboardShortcuts();

  const notes = useBoardStore((state) => state.notes);
  const strokes = useBoardStore((state) => state.strokes);
  const activeStroke = useBoardStore((state) => state.activeStroke);
  const viewport = useBoardStore((state) => state.viewport);
  const activeTool = useBoardStore((state) => state.activeTool);
  const selectedNoteId = useBoardStore((state) => state.selectedNoteId);
  const editingNoteId = useBoardStore((state) => state.editingNoteId);

  const panBy = useBoardStore((state) => state.panBy);
  const createNote = useBoardStore((state) => state.createNote);
  const selectNote = useBoardStore((state) => state.selectNote);
  const setEditingNoteId = useBoardStore((state) => state.setEditingNoteId);
  const startStroke = useBoardStore((state) => state.startStroke);
  const appendStrokePoints = useBoardStore((state) => state.appendStrokePoints);
  const finishStroke = useBoardStore((state) => state.finishStroke);
  const cancelStroke = useBoardStore((state) => state.cancelStroke);
  const deleteStrokes = useBoardStore((state) => state.deleteStrokes);

  const noteList = useMemo(() => Object.values(notes), [notes]);
  const notesInteractive =
    !isSpacePressed && (activeTool === "select" || activeTool === "sticky");

  const getLocalScreenPoint = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) {
      return { screenX: clientX, screenY: clientY };
    }
    return {
      screenX: clientX - rect.left,
      screenY: clientY - rect.top,
    };
  };

  const eraseAlongSegment = (fromWorld: Point2D, toWorld: Point2D) => {
    const state = useBoardStore.getState();
    const hitIds: string[] = [];
    for (const stroke of state.strokes) {
      if (
        doesEraserSegmentHitStroke(
          stroke,
          fromWorld,
          toWorld,
          state.viewport.zoom
        )
      ) {
        hitIds.push(stroke.id);
      }
    }
    if (hitIds.length > 0) {
      deleteStrokes(hitIds);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const isMiddleButton = event.button === 1;
    const isPrimaryButton = event.button === 0;

    if (!isMiddleButton && !isPrimaryButton) {
      return;
    }

    // Middle mouse, Space+drag, or Hand tool always pan.
    if (isMiddleButton || isSpacePressed || activeTool === "hand") {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      interactionRef.current = {
        mode: "pan",
        pointerId: event.pointerId,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
      };
      setIsPanning(true);
      return;
    }

    // If a note textarea is currently focused/editing, blur it cleanly first.
    if (editingNoteId !== null) {
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLTextAreaElement) {
        activeEl.blur();
      } else {
        setEditingNoteId(null);
      }
      selectNote(null);
      return;
    }

    const { screenX, screenY } = getLocalScreenPoint(
      event.clientX,
      event.clientY
    );
    const currentViewport = useBoardStore.getState().viewport;
    const worldPoint = screenToWorld(screenX, screenY, currentViewport);

    if (activeTool === "pen") {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const pressure =
        event.pointerType === "pen" && event.pressure > 0
          ? event.pressure
          : 0.5;
      startStroke([worldPoint.x, worldPoint.y, pressure]);
      interactionRef.current = {
        mode: "draw",
        pointerId: event.pointerId,
      };
      return;
    }

    if (activeTool === "eraser") {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      eraseAlongSegment(worldPoint, worldPoint);
      interactionRef.current = {
        mode: "erase",
        pointerId: event.pointerId,
        lastWorld: worldPoint,
      };
      return;
    }

    if (activeTool === "sticky") {
      event.preventDefault();
      createNote(worldPoint.x, worldPoint.y);
      return;
    }

    if (activeTool === "select") {
      selectNote(null);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const interaction = interactionRef.current;
    if (interaction.mode === "idle" || interaction.pointerId !== event.pointerId) {
      return;
    }

    if (interaction.mode === "pan") {
      const dx = event.clientX - interaction.lastClientX;
      const dy = event.clientY - interaction.lastClientY;
      interaction.lastClientX = event.clientX;
      interaction.lastClientY = event.clientY;
      panBy(dx, dy);
      return;
    }

    const currentViewport = useBoardStore.getState().viewport;

    if (interaction.mode === "draw") {
      const nativeEv = event.nativeEvent;
      const coalesced =
        typeof nativeEv.getCoalescedEvents === "function"
          ? nativeEv.getCoalescedEvents()
          : [];
      const events = coalesced.length > 0 ? coalesced : [nativeEv];

      const points = events.map((ev) => {
        const { screenX, screenY } = getLocalScreenPoint(ev.clientX, ev.clientY);
        const world = screenToWorld(screenX, screenY, currentViewport);
        const pressure =
          ev.pointerType === "pen" && ev.pressure > 0 ? ev.pressure : 0.5;
        return [world.x, world.y, pressure] as [number, number, number];
      });

      appendStrokePoints(points);
      return;
    }

    if (interaction.mode === "erase") {
      const { screenX, screenY } = getLocalScreenPoint(
        event.clientX,
        event.clientY
      );
      const worldPoint = screenToWorld(screenX, screenY, currentViewport);
      eraseAlongSegment(interaction.lastWorld, worldPoint);
      interaction.lastWorld = worldPoint;
    }
  };

  const handlePointerEnd = (
    event: PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const interaction = interactionRef.current;
    if (interaction.mode === "idle" || interaction.pointerId !== event.pointerId) {
      return;
    }

    if (interaction.mode === "draw") {
      if (cancelled) {
        cancelStroke();
      } else {
        finishStroke();
      }
    } else if (interaction.mode === "pan") {
      setIsPanning(false);
    }

    interactionRef.current = { mode: "idle" };
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const cursorClass = isPanning
    ? "canvas--grabbing"
    : isSpacePressed || activeTool === "hand"
    ? "canvas--grab"
    : activeTool === "pen" || activeTool === "sticky"
    ? "canvas--crosshair"
    : activeTool === "eraser"
    ? "canvas--eraser"
    : "canvas--select";

  // Adaptive world grid step keeps the dot grid crisp at all zoom levels.
  const worldGridStep =
    viewport.zoom < 0.35 ? 96 : viewport.zoom < 0.7 ? 48 : 24;
  const screenGridStep = worldGridStep * viewport.zoom;
  const dotRadius = Math.max(0.8, Math.min(2, 1.25 * viewport.zoom));
  const gridOffsetX = viewport.x - screenGridStep / 2;
  const gridOffsetY = viewport.y - screenGridStep / 2;

  return (
    <div
      ref={containerRef}
      className={`canvas-container ${cursorClass}`}
      style={{
        backgroundImage: `radial-gradient(circle, rgba(148, 163, 184, 0.5) ${dotRadius}px, transparent ${dotRadius}px)`,
        backgroundSize: `${screenGridStep}px ${screenGridStep}px`,
        backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => handlePointerEnd(event, false)}
      onPointerCancel={(event) => handlePointerEnd(event, true)}
      onAuxClick={(event) => {
        if (event.button === 1) {
          event.preventDefault();
        }
      }}
    >
      <div
        className="world-layer"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        }}
      >
        <StrokeLayer strokes={strokes} activeStroke={activeStroke} />
        {noteList.map((note) => (
          <StickyNote
            key={note.id}
            note={note}
            isSelected={selectedNoteId === note.id}
            isEditing={editingNoteId === note.id}
            isInteractive={notesInteractive}
            zoom={viewport.zoom}
          />
        ))}
      </div>
    </div>
  );
}
