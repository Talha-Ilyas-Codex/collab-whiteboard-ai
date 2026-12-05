import { create } from "zustand";
import {
  DEFAULT_NOTE_HEIGHT,
  DEFAULT_NOTE_WIDTH,
  NOTE_COLORS,
  PEN_COLORS,
  PEN_SIZES,
  type Note,
  type Stroke,
  type StrokePoint,
  type Tool,
  type Viewport,
} from "../types/board";
import { zoomViewportAtPoint } from "../utils/geometry";
import { createId } from "../utils/id";

// Board data slice: structured to map cleanly onto Yjs shared types (Y.Map & Y.Array) in Phase 2.
export interface BoardSlice {
  notes: Record<string, Note>;
  strokes: Stroke[];
  createNote: (worldX: number, worldY: number, color?: string) => Note;
  updateNoteText: (id: string, text: string) => void;
  updateNoteColor: (id: string, color: string) => void;
  moveNote: (id: string, x: number, y: number) => void;
  deleteNote: (id: string) => void;
  addStroke: (stroke: Stroke) => void;
  deleteStrokes: (ids: string[]) => void;
  clearBoard: () => void;
}

// Viewport slice: strictly local camera state, never persisted or synced into board data.
export interface ViewportSlice {
  viewport: Viewport;
  panBy: (dx: number, dy: number) => void;
  zoomAtPoint: (screenX: number, screenY: number, nextZoom: number) => void;
  resetView: () => void;
}

// UI & tool slice: local interaction state.
export interface UiSlice {
  activeTool: Tool;
  penColor: string;
  penSize: number;
  selectedNoteId: string | null;
  editingNoteId: string | null;
  activeStroke: Stroke | null;
  setActiveTool: (tool: Tool) => void;
  setPenColor: (color: string) => void;
  setPenSize: (size: number) => void;
  selectNote: (id: string | null) => void;
  setEditingNoteId: (id: string | null) => void;
  startStroke: (point: StrokePoint) => void;
  appendStrokePoints: (points: StrokePoint[]) => void;
  finishStroke: () => void;
  cancelStroke: () => void;
}

export type BoardStore = BoardSlice & ViewportSlice & UiSlice;

const INITIAL_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };
const DEFAULT_PEN_COLOR = PEN_COLORS[0] ?? "#1e293b";
const DEFAULT_PEN_SIZE = PEN_SIZES[1]?.value ?? 8;
const DEFAULT_NOTE_COLOR = NOTE_COLORS[0]?.value ?? "#fef08a";

export const useBoardStore = create<BoardStore>((set, get) => ({
  // Board data slice
  notes: {},
  strokes: [],

  createNote: (worldX, worldY, color = DEFAULT_NOTE_COLOR) => {
    const note: Note = {
      id: createId(),
      x: worldX - DEFAULT_NOTE_WIDTH / 2,
      y: worldY - DEFAULT_NOTE_HEIGHT / 2,
      width: DEFAULT_NOTE_WIDTH,
      height: DEFAULT_NOTE_HEIGHT,
      text: "",
      color,
      createdAt: Date.now(),
    };
    set((state) => ({
      notes: {
        ...state.notes,
        [note.id]: note,
      },
      selectedNoteId: note.id,
      editingNoteId: note.id,
    }));
    return note;
  },

  updateNoteText: (id, text) => {
    set((state) => {
      const existing = state.notes[id];
      if (!existing) return state;
      if (existing.text === text) return state;
      return {
        notes: {
          ...state.notes,
          [id]: {
            ...existing,
            text,
          },
        },
      };
    });
  },

  updateNoteColor: (id, color) => {
    set((state) => {
      const existing = state.notes[id];
      if (!existing || existing.color === color) return state;
      return {
        notes: {
          ...state.notes,
          [id]: {
            ...existing,
            color,
          },
        },
      };
    });
  },

  moveNote: (id, x, y) => {
    set((state) => {
      const existing = state.notes[id];
      if (!existing) return state;
      if (existing.x === x && existing.y === y) return state;
      return {
        notes: {
          ...state.notes,
          [id]: {
            ...existing,
            x,
            y,
          },
        },
      };
    });
  },

  deleteNote: (id) => {
    set((state) => {
      if (!state.notes[id]) return state;
      const nextNotes = { ...state.notes };
      delete nextNotes[id];
      return {
        notes: nextNotes,
        selectedNoteId: state.selectedNoteId === id ? null : state.selectedNoteId,
        editingNoteId: state.editingNoteId === id ? null : state.editingNoteId,
      };
    });
  },

  addStroke: (stroke) => {
    set((state) => ({
      strokes: [...state.strokes, stroke],
    }));
  },

  deleteStrokes: (ids) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    set((state) => {
      const nextStrokes = state.strokes.filter((s) => !idSet.has(s.id));
      if (nextStrokes.length === state.strokes.length) return state;
      return { strokes: nextStrokes };
    });
  },

  clearBoard: () => {
    set({
      notes: {},
      strokes: [],
      selectedNoteId: null,
      editingNoteId: null,
      activeStroke: null,
    });
  },

  // Viewport slice
  viewport: INITIAL_VIEWPORT,

  panBy: (dx, dy) => {
    if (dx === 0 && dy === 0) return;
    set((state) => ({
      viewport: {
        ...state.viewport,
        x: state.viewport.x + dx,
        y: state.viewport.y + dy,
      },
    }));
  },

  zoomAtPoint: (screenX, screenY, nextZoom) => {
    set((state) => ({
      viewport: zoomViewportAtPoint(state.viewport, screenX, screenY, nextZoom),
    }));
  },

  resetView: () => {
    set({ viewport: INITIAL_VIEWPORT });
  },

  // UI & tool slice
  activeTool: "pen",
  penColor: DEFAULT_PEN_COLOR,
  penSize: DEFAULT_PEN_SIZE,
  selectedNoteId: null,
  editingNoteId: null,
  activeStroke: null,

  setActiveTool: (tool) => {
    set((state) => ({
      activeTool: tool,
      selectedNoteId: tool === "select" || tool === "sticky" ? state.selectedNoteId : null,
      editingNoteId: tool === "select" || tool === "sticky" ? state.editingNoteId : null,
    }));
  },

  setPenColor: (color) => set({ penColor: color }),
  setPenSize: (size) => set({ penSize: size }),

  selectNote: (id) => {
    set((state) => ({
      selectedNoteId: id,
      editingNoteId: id === state.editingNoteId ? state.editingNoteId : null,
    }));
  },

  setEditingNoteId: (id) => {
    set((state) => ({
      editingNoteId: id,
      selectedNoteId: id ?? state.selectedNoteId,
    }));
  },

  startStroke: (point) => {
    const { penColor, penSize } = get();
    set({
      activeStroke: {
        id: createId(),
        points: [point],
        color: penColor,
        size: penSize,
        createdAt: Date.now(),
      },
      selectedNoteId: null,
      editingNoteId: null,
    });
  },

  appendStrokePoints: (points) => {
    if (points.length === 0) return;
    set((state) => {
      if (!state.activeStroke) return state;
      return {
        activeStroke: {
          ...state.activeStroke,
          points: [...state.activeStroke.points, ...points],
        },
      };
    });
  },

  finishStroke: () => {
    const activeStroke = get().activeStroke;
    if (!activeStroke) return;
    set((state) => ({
      activeStroke: null,
      strokes:
        activeStroke.points.length > 0
          ? [...state.strokes, activeStroke]
          : state.strokes,
    }));
  },

  cancelStroke: () => {
    set({ activeStroke: null });
  },
}));
