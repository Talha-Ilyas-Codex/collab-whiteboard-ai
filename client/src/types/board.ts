export type Tool = "select" | "hand" | "pen" | "sticky" | "eraser";

export type StrokePoint = [x: number, y: number, pressure: number];

export interface Note {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface Stroke {
  id: string;
  points: StrokePoint[];
  color: string;
  size: number;
  createdAt: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface BoardData {
  notes: Record<string, Note>;
  strokes: Stroke[];
}

export interface PenSizeOption {
  label: "S" | "M" | "L";
  value: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;

export const DEFAULT_NOTE_WIDTH = 200;
export const DEFAULT_NOTE_HEIGHT = 160;

export const PEN_COLORS: readonly string[] = [
  "#1e293b", // Slate
  "#2563eb", // Blue
  "#059669", // Emerald
  "#d97706", // Amber
  "#e11d48", // Rose
  "#7c3aed", // Violet
  "#0891b2", // Cyan
];

export const PEN_SIZES: readonly PenSizeOption[] = [
  { label: "S", value: 4 },
  { label: "M", value: 8 },
  { label: "L", value: 14 },
];

export interface NoteColorOption {
  name: string;
  value: string;
}

export const NOTE_COLORS: readonly NoteColorOption[] = [
  { name: "Butter", value: "#fef08a" },
  { name: "Mint", value: "#bbf7d0" },
  { name: "Sky", value: "#bae6fd" },
  { name: "Lavender", value: "#e9d5ff" },
  { name: "Peach", value: "#fed7aa" },
  { name: "Rose", value: "#fecdd3" },
];
