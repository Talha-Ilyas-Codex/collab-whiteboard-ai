import { useEffect, useState, type RefObject } from "react";
import { useBoardStore } from "../store/useBoardStore";

export function useViewportWheel(containerRef: RefObject<HTMLDivElement | null>): void {
  const zoomAtPoint = useBoardStore((state) => state.zoomAtPoint);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();

      let deltaY = event.deltaY;
      if (event.deltaMode === 1) {
        deltaY *= 16;
      } else if (event.deltaMode === 2) {
        deltaY *= 800;
      }

      if (deltaY === 0) return;

      const rect = element.getBoundingClientRect();
      const screenX = event.clientX - rect.left;
      const screenY = event.clientY - rect.top;

      const currentZoom = useBoardStore.getState().viewport.zoom;
      const sensitivity = event.ctrlKey ? 0.01 : 0.0015;
      const zoomFactor = Math.exp(-deltaY * sensitivity);
      zoomAtPoint(screenX, screenY, currentZoom * zoomFactor);
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", handleWheel);
    };
  }, [containerRef, zoomAtPoint]);
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === "TEXTAREA" ||
    tagName === "INPUT" ||
    target.isContentEditable
  );
}

export function useKeyboardShortcuts(): { isSpacePressed: boolean } {
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const state = useBoardStore.getState();

      // Completely disable board shortcuts while editing a note or focused in an input.
      if (state.editingNoteId !== null || isEditableElement(event.target)) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        if (!event.repeat) {
          setIsSpacePressed(true);
        }
        return;
      }

      const key = event.key.toLowerCase();

      switch (key) {
        case "v":
          state.setActiveTool("select");
          break;
        case "h":
          state.setActiveTool("hand");
          break;
        case "p":
          state.setActiveTool("pen");
          break;
        case "n":
          state.setActiveTool("sticky");
          break;
        case "e":
          state.setActiveTool("eraser");
          break;
        case "delete":
        case "backspace":
          if (state.selectedNoteId !== null) {
            event.preventDefault();
            state.deleteNote(state.selectedNoteId);
          }
          break;
        default:
          break;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        setIsSpacePressed(false);
      }
    };

    const handleWindowBlur = () => {
      setIsSpacePressed(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, []);

  return { isSpacePressed };
}
