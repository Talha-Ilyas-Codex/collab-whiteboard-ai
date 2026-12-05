import { load, save } from "./storage";

export interface User {
  name: string;
  color: string;
}

const PALETTE = ["#2F5BEA", "#E5484D", "#1F9D6B", "#E08A00", "#8A5CF5", "#0E9CB8", "#D6409F", "#6B7A1F"];

export function colorForName(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function loadUser(): User | null {
  const name = load<string>("ib:name", "").trim();
  return name ? { name, color: colorForName(name) } : null;
}

export function saveUser(name: string): User {
  const clean = name.trim().slice(0, 24);
  save("ib:name", clean);
  return { name: clean, color: colorForName(clean) };
}
